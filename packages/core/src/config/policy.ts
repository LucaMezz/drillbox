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
	assistant: z.boolean(),
	minPasswordLength: z.int(),
});
export type PublicInstanceConfig = z.infer<typeof publicInstanceConfigSchema>;

export function publicInstanceConfig({
	account,
	assistant,
	auth,
	mcp,
	smtp,
}: InstanceConfig): PublicInstanceConfig {
	return {
		passwordLogin: auth.password.enabled,
		passwordSignUp: passwordSignUpAllowed(auth),
		ssoProviders: auth.sso.map(({ id, name }) => ({ id, name })),
		email: smtp !== undefined,
		requireEmailVerification: auth.requireEmailVerification,
		accountDeletion: account.allowDeletion,
		mcp: mcp.enabled,
		assistant: assistant !== undefined,
		minPasswordLength: auth.password.minLength,
	};
}

/**
 * Whether someone may create an account, with a password or, when
 * `ssoProviderId` is given, through that provider. The configured admin is
 * exempt, so do not ask for it.
 */
export function canCreateAccount(
	{ auth }: InstanceConfig,
	{ email, ssoProviderId }: { email: string; ssoProviderId?: string },
): boolean {
	const methodAllowed =
		ssoProviderId === undefined
			? passwordSignUpAllowed(auth)
			: auth.signUp.enabled &&
				auth.sso.some(({ id, signUp }) => id === ssoProviderId && signUp);
	return methodAllowed && emailAllowed(auth, email);
}

function passwordSignUpAllowed({ password, signUp }: InstanceConfig["auth"]) {
	return signUp.enabled && password.enabled && password.signUp;
}

function emailAllowed({ signUp }: InstanceConfig["auth"], email: string) {
	if (signUp.allowedEmailDomains.length === 0) return true;
	const at = email.lastIndexOf("@");
	return (
		at > 0 &&
		signUp.allowedEmailDomains.includes(email.slice(at + 1).toLowerCase())
	);
}
