/** What a Better Auth client call resolves to. It reports errors instead of throwing them. */
type AuthResult = {
	data: unknown;
	error: { code?: string; message?: string; status: number } | null;
};

const messages: Record<string, string> = {
	ACCOUNT_TEMPORARILY_LOCKED:
		"Too many wrong codes. Wait a few minutes and try again.",
	EMAIL_NOT_VERIFIED: "Verify your email address first.",
	INVALID_BACKUP_CODE: "That recovery code is not valid.",
	INVALID_CODE: "That code is not valid. Check your app and try again.",
	INVALID_EMAIL_OR_PASSWORD: "Email or password is incorrect.",
	INVALID_PASSWORD: "That password is incorrect.",
	INVALID_TOKEN: "This link has expired.",
	INVALID_TWO_FACTOR_COOKIE: "This sign-in has expired. Sign in again.",
	NO_SIGN_IN_METHOD_LEFT:
		"You could not sign in without this one. Add another way to sign in first.",
	SESSION_EXPIRED: "Sign out and in again, then retry.",
	SESSION_NOT_FRESH: "Sign out and in again, then retry.",
	USER_ALREADY_EXISTS: "An account with this email already exists.",
	USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL:
		"An account with this email already exists.",
};

export class AuthError extends Error {
	constructor(
		message: string,
		readonly code?: string,
	) {
		super(message);
		this.name = "AuthError";
	}
}

/** Turns a reported error into a thrown one, so that queries and mutations see it. */
export async function unwrap<R extends AuthResult>(
	result: Promise<R>,
): Promise<NonNullable<R["data"]>> {
	const { data, error } = await result;
	if (error) {
		throw new AuthError(
			messages[error.code ?? ""] ?? messageFor(error),
			error.code,
		);
	}
	return data as NonNullable<R["data"]>;
}

function messageFor({ message, status }: { message?: string; status: number }) {
	if (status === 429) {
		return "Too many attempts. Wait a moment and try again.";
	}
	return message || "The server could not be reached. Try again.";
}
