import { useQuery } from "@tanstack/react-query";

import { QueryView } from "@/components/query-view";
import { orpc } from "@/utils/orpc";

export function Dashboard({ name }: { name: string }) {
	const privateData = useQuery(orpc.privateData.queryOptions());

	return (
		<main className="mx-auto flex max-w-160 flex-col gap-2 p-4 md:p-10">
			<h1 className="text-2xl font-semibold tracking-tight">Dashboard</h1>
			<p>Welcome {name}</p>
			<QueryView query={privateData}>
				{({ message }) => (
					<p className="text-muted-foreground text-sm">API: {message}</p>
				)}
			</QueryView>
		</main>
	);
}
