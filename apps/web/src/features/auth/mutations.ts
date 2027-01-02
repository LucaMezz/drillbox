import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";

import { isOAuthRequest, resumeOAuthUrl } from "@/features/oauth/oauth-request";
import { authClient } from "@/lib/auth-client";
import { AuthError, unwrap } from "@/lib/auth-result";
import { pageUrl } from "@/lib/page-url";

/** Opens a page without what was in memory, such as the password just entered. */
function useEnter() {
	const navigate = useNavigate();
	const queryClient = useQueryClient();
	// The cast keeps the router's checks on `to` and `search`.
	return ((options) => {
		queryClient.clear();
		return navigate(options);
	}) as typeof navigate;
}

const verifiedUrl = () => pageUrl("/verify-email?verified=true");

export function useSignIn() {
	const navigate = useNavigate();
	const enter = useEnter();
	return useMutation({
		mutationFn: (credentials: { email: string; password: string }) =>
			unwrap(authClient.signIn.email(credentials)),
		onSuccess: (data) => {
			if ("twoFactorRedirect" in data) {
				return enter(
					isOAuthRequest()
						? { to: "/two-factor", search: true }
						: { to: "/two-factor" },
				);
			}
			// The client is already on its way back to the app that asked.
			if (isOAuthRequest() && data.redirect) return;
			return enter({ to: "/dashboard" });
		},
		onError: (error, { email }) => {
			if (error instanceof AuthError && error.code === "EMAIL_NOT_VERIFIED") {
				navigate({ to: "/verify-email", search: { email } });
			}
		},
	});
}

export function useSsoSignIn() {
	// On success the browser leaves for the provider.
	return useMutation({
		mutationFn: (provider: string) =>
			unwrap(
				authClient.signIn.social({
					provider,
					callbackURL: resumeOAuthUrl() ?? pageUrl("/dashboard"),
					errorCallbackURL: pageUrl("/login"),
				}),
			),
	});
}

export function useSignUp() {
	const enter = useEnter();
	return useMutation({
		mutationFn: (account: { name: string; email: string; password: string }) =>
			unwrap(
				authClient.signUp.email({ ...account, callbackURL: verifiedUrl() }),
			),
		onSuccess: ({ token }, { email }) =>
			// Without a token there is no session until the email is verified.
			token
				? enter({ to: "/dashboard" })
				: enter({ to: "/verify-email", search: { email } }),
	});
}

export function useRequestPasswordReset() {
	return useMutation({
		mutationFn: (email: string) =>
			unwrap(
				authClient.requestPasswordReset({
					email,
					redirectTo: pageUrl("/reset-password"),
				}),
			),
	});
}

export function useResetPassword(token: string) {
	const navigate = useNavigate();
	return useMutation({
		mutationFn: (newPassword: string) =>
			unwrap(authClient.resetPassword({ newPassword, token })),
		onSuccess: () => navigate({ to: "/login" }),
	});
}

export function useResendVerification() {
	return useMutation({
		mutationFn: (email: string) =>
			unwrap(
				authClient.sendVerificationEmail({
					email,
					callbackURL: verifiedUrl(),
				}),
			),
	});
}

export type SecondFactor = {
	method: "app" | "recovery";
	code: string;
	trustDevice: boolean;
};

export function useVerifySecondFactor() {
	const enter = useEnter();
	return useMutation({
		mutationFn: async ({ method, ...input }: SecondFactor) => {
			if (method === "app") {
				await unwrap(authClient.twoFactor.verifyTotp(input));
			} else {
				await unwrap(authClient.twoFactor.verifyBackupCode(input));
			}
		},
		onSuccess: () => {
			if (!isOAuthRequest()) return enter({ to: "/dashboard" });
		},
	});
}
