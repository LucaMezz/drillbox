import { Skeleton } from "@drillbox/ui/components/skeleton";
import type { UseQueryResult } from "@tanstack/react-query";
import type { ReactNode } from "react";

import { LoadError } from "./load-error";

/** Shows a query's data, or that it is loading or has failed. */
export function QueryView<T>({
	query,
	children,
}: {
	query: UseQueryResult<T, Error>;
	children: (data: T) => ReactNode;
}) {
	if (query.data !== undefined) return children(query.data);
	if (query.isError) return <LoadError onRetry={() => query.refetch()} />;
	return (
		<div role="status" aria-label="Loading">
			<Skeleton className="h-16 w-full" />
		</div>
	);
}
