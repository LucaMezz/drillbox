import { createFileRoute, redirect } from "@tanstack/react-router";

import { ForgotPassword } from "@/features/auth/forgot-password";

export const Route = createFileRoute("/_guest/forgot-password")({
	beforeLoad: ({ context: { config } }) => {
		if (!config.passwordLogin || !config.email) {
			throw redirect({ to: "/login" });
		}
	},
	component: ForgotPassword,
});
