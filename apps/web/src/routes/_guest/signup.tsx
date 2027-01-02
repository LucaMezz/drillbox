import { createFileRoute, redirect } from "@tanstack/react-router";

import { SignUp } from "@/features/auth/sign-up";
import { requireSignedOut } from "@/lib/session";

export const Route = createFileRoute("/_guest/signup")({
	beforeLoad: async ({ context }) => {
		if (!context.config.passwordSignUp) throw redirect({ to: "/login" });
		await requireSignedOut();
	},
	component: RouteComponent,
});

function RouteComponent() {
	const { config } = Route.useRouteContext();
	return <SignUp config={config} />;
}
