import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

import { SignIn } from "@/features/auth/sign-in";
import { requireSignedOut } from "@/lib/session";

export const Route = createFileRoute("/_guest/login")({
	validateSearch: z.object({ error: z.string().optional().catch(undefined) }),
	beforeLoad: requireSignedOut,
	component: RouteComponent,
});

function RouteComponent() {
	const { config } = Route.useRouteContext();
	const { error } = Route.useSearch();
	return <SignIn config={config} ssoError={error} />;
}
