import { createFileRoute, redirect } from "@tanstack/react-router";

import { ConnectedAppsSettings } from "@/features/settings/connected-apps";
import { isSectionAvailable } from "@/features/settings/sections";

export const Route = createFileRoute("/_auth/settings/connected-apps")({
	beforeLoad: ({ context }) => {
		if (!isSectionAvailable(context.config, "/settings/connected-apps")) {
			throw redirect({ to: "/settings/account" });
		}
	},
	component: RouteComponent,
});

function RouteComponent() {
	const { config } = Route.useRouteContext();
	return <ConnectedAppsSettings appSignIn={config.appSignIn} />;
}
