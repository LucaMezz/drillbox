import { redirect } from "@tanstack/react-router";

import { authClient } from "./auth-client";

/** Sends visitors who are signed in already to the dashboard. */
export async function requireSignedOut() {
	const session = await authClient.getSession();
	if (session.data) throw redirect({ to: "/dashboard" });
}
