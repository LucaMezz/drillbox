import { createFileRoute } from "@tanstack/react-router";

import Header from "@/components/header";
import { Dashboard } from "@/features/dashboard/dashboard";
import { useSession } from "@/lib/use-session";

export const Route = createFileRoute("/_auth/dashboard")({
	component: RouteComponent,
});

function RouteComponent() {
	const { user } = useSession();
	return (
		<>
			<Header />
			<Dashboard name={user.name} />
		</>
	);
}
