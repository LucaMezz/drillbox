// Not read straight off the object: the code comes from the address, and may be
// "constructor".
const messages = new Map(
	Object.entries({
		access_denied: "Sign-in was cancelled.",
		account_not_linked:
			"An account with this email already exists. Sign in to it, then link this provider in settings.",
		oauth_provider_not_found:
			"The sign-in provider is not available. Try again in a moment.",
		signup_not_allowed: "This server does not accept new accounts for you.",
	}),
);

/** Explains the `error` code that a failed single sign-on returns with. */
export function ssoErrorMessage(code: string) {
	return (
		messages.get(code.toLowerCase()) ??
		"Signing in with that provider did not work. Try again."
	);
}
