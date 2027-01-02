import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

import { ResetPassword } from "@/features/auth/reset-password";

export const Route = createFileRoute("/_guest/reset-password")({
	validateSearch: z.object({ token: z.string().optional().catch(undefined) }),
	component: RouteComponent,
});

function RouteComponent() {
	const { config } = Route.useRouteContext();
	const { token } = Route.useSearch();
	return <ResetPassword config={config} token={token} />;
}
