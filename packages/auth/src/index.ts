import { apiKey } from "@better-auth/api-key";
import { drizzleAdapter } from "@better-auth/drizzle-adapter/relations-v2";
import {
	canCreateAccount,
	type InstanceConfig,
	isEmailDomainAllowed,
	isUsableSignInMethod,
	mcpResource,
	publicInstanceConfig,
} from "@drillbox/core/config";
import type { Mail, Mailer } from "@drillbox/core/mail";
import type { Database } from "@drillbox/db";
import * as schema from "@drillbox/db/schema/auth";
import { betterAuth } from "better-auth";
import {
	APIError,
	createAuthMiddleware,
	getSessionFromCtx,
} from "better-auth/api";
import { admin, genericOAuth, twoFactor } from "better-auth/plugins";
import { closedOAuthPaths, oauthPlugins } from "./oauth";

const daySeconds = 24 * 60 * 60;

export type AuthOptions = {
	config: InstanceConfig;
	database: Database;
	/** Absent when the instance has no SMTP server. */
	mailer?: Mailer | undefined;
	secret: string;
	/** The origin people open in the browser. */
	publicUrl: string;
	trustedOrigins: string[];
	/** The origin of the web app. */
	webOrigin: string;
};

export function createAuth({
	config,
	database,
	mailer,
	secret,
	publicUrl,
	trustedOrigins,
	webOrigin,
}: AuthOptions) {
	const { auth, account, trustedProxies } = config;
	const sessionSeconds = auth.sessionDays * daySeconds;
	const send = mailer && ((mail: Mail) => sendInBackground(mailer, mail));

	const resource = mcpResource(config, webOrigin);

	return betterAuth({
		appName: "drillbox",
		baseURL: publicUrl,
		secret,
		trustedOrigins,
		database: drizzleAdapter(database, {
			provider: "pg",
			schema,
			transaction: true,
		}),
		emailAndPassword: {
			enabled: auth.password.enabled,
			disableSignUp: !publicInstanceConfig(config).passwordSignUp,
			minPasswordLength: auth.password.minLength,
			requireEmailVerification: auth.requireEmailVerification,
			revokeSessionsOnPasswordReset: true,
			...(send &&
				auth.password.enabled && {
					sendResetPassword: async ({ user, url }) =>
						send({
							to: user.email,
							subject: "Reset your drillbox password",
							text: `Open this link to choose a new password:\n\n${url}\n\nIf you did not ask for this, ignore this mail.`,
						}),
				}),
		},
		disabledPaths: [
			...closedOAuthPaths,
			// These stay reachable when password login is off, so close them.
			...(auth.password.enabled
				? []
				: ["/request-password-reset", "/reset-password", "/change-password"]),
			// Keys are managed through the API of the app, which applies its policy.
			...["create", "verify", "get", "update", "delete", "list"].map(
				(action) => `/api-key/${action}`,
			),
			// There is no screen for managing users, so nothing needs these yet.
			...[
				"ban-user",
				"create-user",
				"get-user",
				"has-permission",
				"impersonate-user",
				"list-user-sessions",
				"list-users",
				"remove-user",
				"revoke-user-session",
				"revoke-user-sessions",
				"set-role",
				"set-user-password",
				"stop-impersonating",
				"unban-user",
				"update-user",
			].map((action) => `/admin/${action}`),
		],
		...(send && {
			emailVerification: {
				sendOnSignIn: auth.requireEmailVerification,
				sendVerificationEmail: async ({ user, url }) =>
					send({
						to: user.email,
						subject: "Confirm your email address for drillbox",
						text: `Open this link to confirm your email address:\n\n${url}\n\nIf you did not ask for this, ignore this mail.`,
					}),
			},
		}),
		user: {
			changeEmail: { enabled: send !== undefined },
			deleteUser: { enabled: account.allowDeletion },
			// Runs for every way to create an account, whatever the endpoint.
			validateUserInfo: ({ user, source }) => {
				if (source.action !== "create-user") return;
				// An admin may create accounts that nobody can sign up for.
				if (source.method === "admin") return;
				const newAccount = {
					email: user.email ?? "",
					emailVerified: user.emailVerified,
					ssoProviderId: source.oauth?.providerId,
				};
				if (canCreateAccount(config, newAccount)) return;
				if (canCreateAccount(config, { ...newAccount, emailVerified: true })) {
					return {
						error: "provider_email_not_verified",
						errorDescription: "The provider does not report a verified email",
					};
				}
				return {
					error: "signup_not_allowed",
					errorDescription: "This instance does not allow this new account",
				};
			},
		},
		hooks: {
			before: createAuthMiddleware(async (ctx) => {
				if (
					ctx.path === "/change-email" &&
					!isEmailDomainAllowed(config, String(ctx.body?.newEmail))
				) {
					throw new APIError("BAD_REQUEST", {
						code: "EMAIL_DOMAIN_NOT_ALLOWED",
						message:
							"This server does not accept email addresses in that domain",
					});
				}
				if (ctx.path !== "/unlink-account") return;
				// Better Auth counts every linked account, even one that no longer works.
				const session = await getSessionFromCtx(ctx);
				if (!session) return;
				const accounts = await ctx.context.internalAdapter.findAccounts(
					session.user.id,
				);
				const canStillSignIn = accounts.some(
					({ id, providerId }) =>
						id !== ctx.body?.accountId &&
						isUsableSignInMethod(config, providerId),
				);
				if (canStillSignIn) return;
				throw new APIError("BAD_REQUEST", {
					code: "NO_SIGN_IN_METHOD_LEFT",
					message: "Unlinking this would leave no way to sign in",
				});
			}),
		},
		account: { encryptOAuthTokens: true },
		session: {
			expiresIn: sessionSeconds,
			updateAge: Math.min(daySeconds, sessionSeconds / 2),
		},
		advanced: {
			// Browsers drop Secure cookies on plain HTTP, except on localhost.
			useSecureCookies: new URL(publicUrl).protocol === "https:",
			// nginx sets X-Real-IP to the address that connected to it, and appends
			// that address to X-Forwarded-For, which the client may have started.
			ipAddress:
				trustedProxies.length === 0
					? { ipAddressHeaders: ["x-real-ip"] }
					: { ipAddressHeaders: ["x-forwarded-for"], trustedProxies },
		},
		logger: { log: logWithoutDetails },
		plugins: [
			twoFactor(),
			...(resource ? oauthPlugins(config, { resource, webOrigin }) : []),
			admin(),
			apiKey({
				defaultPrefix: "dbx_",
				requireName: true,
				maximumNameLength: 64,
				// Enough of a key to tell it apart in a list.
				startingCharactersConfig: { charactersLength: 12 },
				keyExpiration: { maxExpiresIn: 3650 },
				rateLimit: { enabled: false },
			}),
			genericOAuth({
				config: auth.sso.map(({ id, name, issuer, ...provider }) => ({
					providerId: id,
					name,
					discoveryUrl: `${issuer.replace(/\/+$/, "")}/.well-known/openid-configuration`,
					clientId: provider.clientId,
					clientSecret: provider.clientSecret,
					scopes: provider.scopes,
					requireEmailVerification: auth.requireEmailVerification,
				})),
			}),
		],
	});
}

/** Not awaited, or the response time would tell whether an account exists. */
function sendInBackground(mailer: Mailer, mail: Mail) {
	mailer.send(mail).catch((error) => {
		console.error(`Could not send "${mail.subject}"`, error);
	});
}

/** Error details are left out: Better Auth puts OAuth state values in them. */
function logWithoutDetails(
	level: "debug" | "info" | "success" | "warn" | "error",
	message: string,
	...details: unknown[]
) {
	const causes = details.flatMap((detail) =>
		detail instanceof Error ? [detail.stack ?? detail.message] : [],
	);
	const method = level === "error" || level === "warn" ? level : "info";
	console[method](["[Better Auth]", message, ...causes].join(" "));
}

export type Auth = ReturnType<typeof createAuth>;
export type Session = Auth["$Infer"]["Session"];
