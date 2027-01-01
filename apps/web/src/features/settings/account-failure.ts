export type AccountFailure = "link" | "emailChange";

/**
 * Which flow came back to the account page with an error. Better Auth adds the
 * same `error` to every address, so each flow also marks its own.
 */
export function accountFailure({
	linkFailed,
	emailChange,
	error,
}: {
	linkFailed?: boolean;
	emailChange?: boolean;
	error?: string;
}): AccountFailure | undefined {
	if (linkFailed) return "link";
	if (emailChange && error) return "emailChange";
}
