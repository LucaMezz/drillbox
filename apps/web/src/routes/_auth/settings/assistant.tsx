import { createFileRoute, redirect } from "@tanstack/react-router";

import { AssistantSettings } from "@/features/settings/assistant";
import { isSectionAvailable } from "@/features/settings/sections";

export const Route = createFileRoute("/_auth/settings/assistant")({
	beforeLoad: ({ context }) => {
		if (!isSectionAvailable(context.config, "/settings/assistant")) {
			throw redirect({ to: "/settings/account" });
		}
	},
	component: RouteComponent,
});

function RouteComponent() {
	const { config } = Route.useRouteContext();
	return <AssistantSettings config={config} />;
}
