import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";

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
	return (
		<>
			<ThemeSync />
			<Outlet />
		</>
	);
}
