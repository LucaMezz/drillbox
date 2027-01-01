import { createFileRoute, Outlet } from "@tanstack/react-router";

import { SettingsLayout } from "@/features/settings/settings-layout";

export const Route = createFileRoute("/_auth/settings")({
	component: RouteComponent,
});

function RouteComponent() {
	const { config } = Route.useRouteContext();
	return (
		<SettingsLayout config={config}>
			<Outlet />
		</SettingsLayout>
	);
}
