import { vi } from "vitest";

const ok = (data: unknown = {}) =>
	vi.fn().mockResolvedValue({ data, error: null });

export const session = {
	session: { id: "session-1", token: "token-1" },
	user: {
		id: "user-1",
		name: "Ada",
		email: "ada@example.com",
		emailVerified: true,
		twoFactorEnabled: false,
	},
};

/** Stands in for the Better Auth client: `vi.mock("@/lib/auth-client", () => import(...))`. */
export const authClient = {
	useSession: vi.fn(() => ({ data: session, isPending: false })),
	getSession: ok(session),
	signIn: { email: ok(), social: ok() },
	signUp: { email: ok({ token: "token-1" }) },
	signOut: ok(),
	requestPasswordReset: ok(),
	resetPassword: ok(),
	sendVerificationEmail: ok(),
	updateUser: ok(),
	changeEmail: ok(),
	changePassword: ok(),
	deleteUser: ok({ success: true, message: "User deleted" }),
	listAccounts: ok([]),
	linkSocial: ok(),
	unlinkAccount: ok(),
	listSessions: ok([]),
	revokeSession: ok(),
	revokeOtherSessions: ok(),
	oauth2: {
		publicClient: ok({ client_name: "Test app" }),
		consent: ok({ redirect: true, url: "http://127.0.0.1:9999/callback" }),
	},
	twoFactor: {
		enable: ok(),
		disable: ok(),
		verifyTotp: ok(),
		verifyBackupCode: ok(),
		generateBackupCodes: ok(),
	},
};

export function failure(code: string, status = 400) {
	return { data: null, error: { code, message: code, status } };
}
