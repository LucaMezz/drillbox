import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";

import Header from "@/components/header";
import { useSession } from "@/lib/use-session";
import { orpc } from "@/utils/orpc";

export const Route = createFileRoute("/_auth/dashboard")({
	component: RouteComponent,
});

function RouteComponent() {
	const { user } = useSession();
	const privateData = useQuery(orpc.privateData.queryOptions());

	return (
		<>
			<Header />
			<main className="mx-auto flex max-w-160 flex-col gap-2 p-4 md:p-10">
				<h1 className="text-2xl font-semibold tracking-tight">Dashboard</h1>
				<p>Welcome {user.name}</p>
				<p className="text-muted-foreground text-sm">
					API: {privateData.data?.message}
				</p>
			</main>
		</>
	);
}
