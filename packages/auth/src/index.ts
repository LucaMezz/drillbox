import { drizzleAdapter } from "@better-auth/drizzle-adapter/relations-v2";
import {
	canCreateAccount,
	type InstanceConfig,
	publicInstanceConfig,
} from "@drillbox/core/config";
import type { Mail, Mailer } from "@drillbox/core/mail";
import type { Database } from "@drillbox/db";
import * as schema from "@drillbox/db/schema/auth";
import { betterAuth } from "better-auth";
import { genericOAuth, twoFactor } from "better-auth/plugins";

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
};

export function createAuth({
	config,
	database,
	mailer,
	secret,
	publicUrl,
	trustedOrigins,
}: AuthOptions) {
	const { auth, account } = config;
	const sessionSeconds = auth.sessionDays * daySeconds;
	const send = mailer && ((mail: Mail) => sendInBackground(mailer, mail));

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
		// These stay reachable when password login is off, so close them.
		disabledPaths: auth.password.enabled
			? []
			: ["/request-password-reset", "/reset-password", "/change-password"],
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
				const allowed = canCreateAccount(config, {
					email: user.email ?? "",
					ssoProviderId: source.oauth?.providerId,
				});
				if (allowed) return;
				return {
					error: "signup_not_allowed",
					errorDescription: "This instance does not allow this new account",
				};
			},
		},
		session: {
			expiresIn: sessionSeconds,
			updateAge: Math.min(daySeconds, sessionSeconds / 2),
		},
		advanced: {
			// Browsers drop Secure cookies on plain HTTP, except on localhost.
			useSecureCookies: new URL(publicUrl).protocol === "https:",
		},
		plugins: [
			twoFactor(),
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

export type Auth = ReturnType<typeof createAuth>;
export type Session = Auth["$Infer"]["Session"];
