import { createFileRoute, redirect } from "@tanstack/react-router";
import { z } from "zod";

import { VerifyEmail } from "@/features/auth/verify-email";

export const Route = createFileRoute("/_guest/verify-email")({
	validateSearch: z.object({
		email: z.string().optional().catch(undefined),
		verified: z.boolean().optional().catch(undefined),
		error: z.string().optional().catch(undefined),
	}),
	beforeLoad: ({ search: { email, verified, error } }) => {
		if (!email && !verified && !error) throw redirect({ to: "/login" });
	},
	component: RouteComponent,
});

function RouteComponent() {
	return <VerifyEmail {...Route.useSearch()} />;
}
