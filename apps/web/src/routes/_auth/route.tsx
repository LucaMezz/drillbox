import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";

import { AssistantPanel } from "@/features/assistant/panel";
import { AssistantProvider } from "@/features/assistant/state";
import { ThemeSync } from "@/features/settings/theme-sync";
import { authClient } from "@/lib/auth-client";
import { loadInstanceConfig } from "@/lib/instance";

export const Route = createFileRoute("/_auth")({
	component: AuthenticatedLayout,
	beforeLoad: async ({ context }) => {
		const session = await authClient.getSession();
		if (!session.data) {
			throw redirect({
				to: "/login",
			});
		}
		return {
			session: session.data,
			config: await loadInstanceConfig(context.queryClient),
		};
	},
});

function AuthenticatedLayout() {
	const { config } = Route.useRouteContext();
	return (
		<AssistantProvider configured={config.assistant}>
			<ThemeSync />
			<div className="flex min-h-svh">
				<div className="min-w-0 flex-1">
					<Outlet />
				</div>
				<AssistantPanel />
			</div>
		</AssistantProvider>
	);
}
