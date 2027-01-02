import { z } from "zod";

import type { InstanceConfig } from "./schema";

/** What anyone may know about the instance, signed in or not. */
export const publicInstanceConfigSchema = z.object({
	passwordLogin: z.boolean(),
	passwordSignUp: z.boolean(),
	ssoProviders: z.array(z.object({ id: z.string(), name: z.string() })),
	email: z.boolean(),
	requireEmailVerification: z.boolean(),
	accountDeletion: z.boolean(),
	mcp: z.boolean(),
	/** Whether apps can sign in to the MCP server, besides using a key. */
	appSignIn: z.boolean(),
	assistant: z.boolean(),
	minPasswordLength: z.int(),
});
export type PublicInstanceConfig = z.infer<typeof publicInstanceConfigSchema>;

export function publicInstanceConfig(
	config: InstanceConfig,
	webOrigin?: string,
): PublicInstanceConfig {
	const { account, assistant, auth, mcp, smtp } = config;
	return {
		passwordLogin: auth.password.enabled,
		passwordSignUp: passwordSignUpAllowed(auth),
		ssoProviders: auth.sso.map(({ id, name }) => ({ id, name })),
		email: smtp !== undefined,
		requireEmailVerification: auth.requireEmailVerification,
		accountDeletion: account.allowDeletion,
		mcp: mcp.enabled,
		appSignIn:
			webOrigin !== undefined && mcpResource(config, webOrigin) !== null,
		assistant: assistant !== undefined,
		minPasswordLength: auth.password.minLength,
	};
}

/**
 * Whether someone may create an account, with a password or, when
 * `ssoProviderId` is given, through that provider. The configured admin is
 * exempt, so do not ask for it. With a domain list, a provider must have
 * verified the email, or anyone could claim an address in an allowed domain.
 */
export function canCreateAccount(
	{ auth }: InstanceConfig,
	{
		email,
		emailVerified = false,
		ssoProviderId,
	}: {
		email: string;
		emailVerified?: boolean | undefined;
		ssoProviderId?: string | undefined;
	},
): boolean {
	const methodAllowed =
		ssoProviderId === undefined
			? passwordSignUpAllowed(auth)
			: auth.signUp.enabled &&
				auth.sso.some(({ id, signUp }) => id === ssoProviderId && signUp) &&
				(emailVerified || auth.signUp.allowedEmailDomains.length === 0);
	return methodAllowed && isEmailDomainAllowed({ auth }, email);
}

/** Whether a linked account still lets its owner sign in. */
export function isUsableSignInMethod(
	{ auth }: InstanceConfig,
	providerId: string,
): boolean {
	return providerId === "credential"
		? auth.password.enabled
		: auth.sso.some(({ id }) => id === providerId);
}

/**
 * The address OAuth tokens for the MCP server are issued for, or null where
 * apps can only use access keys: OAuth needs HTTPS, except on this machine.
 */
export function mcpResource(
	{ mcp }: InstanceConfig,
	webOrigin: string,
): string | null {
	const { protocol, hostname, origin } = new URL(webOrigin);
	const secure =
		protocol === "https:" ||
		["localhost", "127.0.0.1", "[::1]"].includes(hostname);
	return mcp.enabled && secure ? `${origin}/mcp` : null;
}

/** Settings that are valid but probably weaker than they look. */
export function configWarnings({ auth }: InstanceConfig): string[] {
	const unprovenDomains =
		auth.signUp.allowedEmailDomains.length > 0 &&
		passwordSignUpAllowed(auth) &&
		!auth.requireEmailVerification;
	return unprovenDomains
		? [
				"auth.signUp.allowedEmailDomains does not stop outsiders: anyone can sign up with a password and an address in those domains that is not theirs. Turn on auth.requireEmailVerification or turn off auth.password.signUp.",
			]
		: [];
}

function passwordSignUpAllowed({ password, signUp }: InstanceConfig["auth"]) {
	return signUp.enabled && password.enabled && password.signUp;
}

/** Whether accounts may have this address, by the domain list alone. */
export function isEmailDomainAllowed(
	{ auth: { signUp } }: Pick<InstanceConfig, "auth">,
	email: string,
): boolean {
	if (signUp.allowedEmailDomains.length === 0) return true;
	const at = email.lastIndexOf("@");
	return (
		at > 0 &&
		signUp.allowedEmailDomains.includes(email.slice(at + 1).toLowerCase())
	);
}
