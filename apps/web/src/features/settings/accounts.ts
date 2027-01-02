import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { useLeave } from "@/features/auth/use-sign-out";
import { authClient } from "@/lib/auth-client";
import { unwrap } from "@/lib/auth-result";
import { pageUrl } from "@/lib/page-url";

import type { SignInMethod } from "./sign-in-methods";

const accountsKey = ["auth", "accounts"];

export type User = {
	name: string;
	email: string;
	twoFactorEnabled?: boolean | null;
};

/** The ways the signed-in user can sign in. */
export function useSignInMethods() {
	return useQuery({
		queryKey: accountsKey,
		queryFn: (): Promise<SignInMethod[]> => unwrap(authClient.listAccounts()),
	});
}

export function useUpdateName() {
	return useMutation({
		mutationFn: (name: string) => unwrap(authClient.updateUser({ name })),
	});
}

export function useChangeEmail() {
	return useMutation({
		mutationFn: (newEmail: string) =>
			unwrap(
				authClient.changeEmail({
					newEmail,
					callbackURL: pageUrl("/settings/account?emailChange=true"),
				}),
			),
	});
}

export function useLinkProvider() {
	return useMutation({
		mutationFn: (provider: string) =>
			unwrap(
				authClient.linkSocial({
					provider,
					callbackURL: pageUrl("/settings/account"),
					errorCallbackURL: pageUrl("/settings/account?linkFailed=true"),
				}),
			),
	});
}

export function useUnlink() {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: (accountId: string) =>
			unwrap(authClient.unlinkAccount({ accountId })),
		onSuccess: () => queryClient.invalidateQueries({ queryKey: accountsKey }),
	});
}

export function useDeleteAccount() {
	const leave = useLeave();
	return useMutation({
		mutationFn: (password?: string) =>
			unwrap(authClient.deleteUser(password ? { password } : {})),
		onSuccess: leave,
	});
}
