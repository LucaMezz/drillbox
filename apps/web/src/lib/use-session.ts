import { getRouteApi } from "@tanstack/react-router";

import { authClient } from "./auth-client";

const authRoute = getRouteApi("/_auth");

/** The signed-in user's session, for pages below `/_auth`. It follows changes to the user. */
export function useSession() {
	const { session } = authRoute.useRouteContext();
	return authClient.useSession().data ?? session;
}
