import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

import { AccountSettings } from "@/features/settings/account";
import { accountFailure } from "@/features/settings/account-failure";
import { useSession } from "@/lib/use-session";

export const Route = createFileRoute("/_auth/settings/account")({
	validateSearch: z.object({
		linkFailed: z.boolean().optional().catch(undefined),
		emailChange: z.boolean().optional().catch(undefined),
		error: z.string().optional().catch(undefined),
	}),
	component: RouteComponent,
});

function RouteComponent() {
	const { config } = Route.useRouteContext();
	const search = Route.useSearch();
	const { user } = useSession();
	return (
		<AccountSettings
			config={config}
			user={user}
			failure={accountFailure(search)}
		/>
	);
}
