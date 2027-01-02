import type { InstanceConfig } from "@/lib/instance";

// Not read straight off the object: the code comes from the address, and may be
// "constructor".
const messages = new Map(
	Object.entries({
		access_denied: "Sign-in was cancelled.",
		email_not_verified:
			"Open the link we sent to your email address, then sign in again.",
		oauth_provider_not_found:
			"The sign-in provider is not available. Try again in a moment.",
		provider_email_not_verified:
			"This server needs a verified email address, and that provider does not report your email address as verified. Ask the person who runs the provider.",
		signup_not_allowed: "This server does not accept new accounts for you.",
	}),
);

/** Explains the `error` code that a failed single sign-on returns with. */
export function ssoErrorMessage(
	code: string,
	{ passwordLogin }: Pick<InstanceConfig, "passwordLogin">,
) {
	const key = code.toLowerCase();
	if (key === "account_not_linked") {
		return passwordLogin
			? "An account with this email already exists. Sign in with your password, then link this provider in settings."
			: "An account with this email already exists, but this provider is not linked to it. Ask the person who runs this server.";
	}
	return (
		messages.get(key) ??
		"Signing in with that provider did not work. Try again."
	);
}
