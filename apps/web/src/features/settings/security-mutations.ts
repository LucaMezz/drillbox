import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { authClient } from "@/lib/auth-client";
import { unwrap } from "@/lib/auth-result";

const sessionsKey = ["auth", "sessions"];

export function useSessions() {
	return useQuery({
		queryKey: sessionsKey,
		queryFn: () => unwrap(authClient.listSessions()),
	});
}

function useRefreshSessions() {
	const queryClient = useQueryClient();
	return () => queryClient.invalidateQueries({ queryKey: sessionsKey });
}

/** Signs out one session, or every other one when no token is given. */
export function useRevokeSessions() {
	const refresh = useRefreshSessions();
	return useMutation({
		mutationFn: async (token?: string) => {
			if (token) await unwrap(authClient.revokeSession({ token }));
			else await unwrap(authClient.revokeOtherSessions());
		},
		onSuccess: refresh,
	});
}

export function useChangePassword() {
	const refresh = useRefreshSessions();
	return useMutation({
		mutationFn: (passwords: { currentPassword: string; newPassword: string }) =>
			unwrap(
				authClient.changePassword({ ...passwords, revokeOtherSessions: true }),
			),
		onSuccess: refresh,
	});
}

/** Starts the set-up. Two-factor is on once a first code is confirmed. */
export function useStartTwoFactor() {
	return useMutation({
		mutationFn: async (password: string) => {
			const data = await unwrap(authClient.twoFactor.enable({ password }));
			if (!("totpURI" in data)) {
				throw new Error("The server did not offer an authenticator app.");
			}
			return { uri: data.totpURI, recoveryCodes: data.backupCodes };
		},
	});
}

export function useConfirmTwoFactor() {
	const refresh = useRefreshSessions();
	return useMutation({
		mutationFn: (code: string) =>
			unwrap(authClient.twoFactor.verifyTotp({ code })),
		// Turning two-factor on or off replaces this session with a new one.
		onSuccess: refresh,
	});
}

export function useDisableTwoFactor() {
	const refresh = useRefreshSessions();
	return useMutation({
		mutationFn: (password: string) =>
			unwrap(authClient.twoFactor.disable({ password })),
		onSuccess: refresh,
	});
}

export function useNewRecoveryCodes() {
	return useMutation({
		mutationFn: async (password: string) => {
			const { backupCodes } = await unwrap(
				authClient.twoFactor.generateBackupCodes({ password }),
			);
			return backupCodes;
		},
	});
}
