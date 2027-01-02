import type { AppRouterClient } from "@drillbox/api/routers/index";
import type { QueryClient } from "@tanstack/react-query";

import { orpc } from "@/utils/orpc";

/** What the owner of this instance switched on. The server enforces it too. */
export type InstanceConfig = Awaited<
	ReturnType<AppRouterClient["instance"]["config"]>
>;

export function loadInstanceConfig(queryClient: QueryClient) {
	// It only changes when the server restarts.
	return queryClient.ensureQueryData(
		orpc.instance.config.queryOptions({
			staleTime: Number.POSITIVE_INFINITY,
			gcTime: Number.POSITIVE_INFINITY,
		}),
	);
}
