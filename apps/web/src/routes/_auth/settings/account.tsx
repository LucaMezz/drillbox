import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

import { AccountSettings } from "@/features/settings/account";
import { useSession } from "@/lib/use-session";

export const Route = createFileRoute("/_auth/settings/account")({
	// Set when linking a provider failed.
	validateSearch: z.object({ error: z.string().optional().catch(undefined) }),
	component: RouteComponent,
});

function RouteComponent() {
	const { config } = Route.useRouteContext();
	const { error } = Route.useSearch();
	const { user } = useSession();
	return (
		<AccountSettings
			config={config}
			user={user}
			linkFailed={error !== undefined}
		/>
	);
}
