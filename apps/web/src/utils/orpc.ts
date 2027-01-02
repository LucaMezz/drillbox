import type { AppRouterClient } from "@drillbox/api/routers/index";
import { createORPCClient } from "@orpc/client";
import { RPCLink } from "@orpc/client/fetch";
import { createTanstackQueryUtils } from "@orpc/tanstack-query";
import { QueryClient } from "@tanstack/react-query";

export const queryClient = new QueryClient();

// The page and the API share one origin: nginx, or Vite in development, proxies
// the API paths to the server.
const link = new RPCLink({
	origin: window.location.origin,
	url: "/rpc",
});

const client: AppRouterClient = createORPCClient(link);

export const orpc = createTanstackQueryUtils(client);
