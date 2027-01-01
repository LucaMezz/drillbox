import { createFileRoute, Outlet } from "@tanstack/react-router";

import { AuthLayout } from "@/features/auth/auth-layout";
import { loadInstanceConfig } from "@/lib/instance";

export const Route = createFileRoute("/_guest")({
	beforeLoad: async ({ context }) => ({
		config: await loadInstanceConfig(context.queryClient),
	}),
	component: () => (
		<AuthLayout>
			<Outlet />
		</AuthLayout>
	),
});
