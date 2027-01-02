import { createFileRoute } from "@tanstack/react-router";

import { SecuritySettings } from "@/features/settings/security";
import { useSession } from "@/lib/use-session";

export const Route = createFileRoute("/_auth/settings/security")({
	component: RouteComponent,
});

function RouteComponent() {
	const { config } = Route.useRouteContext();
	const { session, user } = useSession();
	return (
		<SecuritySettings
			config={config}
			user={user}
			currentSessionId={session.id}
		/>
	);
}
