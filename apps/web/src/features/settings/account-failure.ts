export type AccountFailure = { flow: "link" | "emailChange"; message: string };

// A map, because the code comes from the address and may be "constructor".
const linkMessages = new Map(
	Object.entries({
		access_denied: "Linking was cancelled.",
		account_already_linked_to_different_user:
			"That sign-in is already linked to another account here.",
		email_does_not_match:
			"That provider has another email address for you. It must be the one of this account.",
		unable_to_link_account:
			"That provider does not report your email address as verified, so it cannot be linked. Ask the person who runs the provider.",
	}),
);

/**
 * Which flow came back to the account page with an error, and why. Better Auth
 * adds the same `error` to every address, so each flow also marks its own.
 */
export function accountFailure({
	linkFailed,
	emailChange,
	error,
}: {
	linkFailed?: boolean | undefined;
	emailChange?: boolean | undefined;
	error?: string | undefined;
}): AccountFailure | undefined {
	if (linkFailed) {
		const message =
			linkMessages.get(error ?? "") ??
			"That provider could not be linked. Try again.";
		return { flow: "link", message };
	}
	if (emailChange && error) {
		return {
			flow: "emailChange",
			message:
				"That link has expired. Change your email again to get a new one.",
		};
	}
}
