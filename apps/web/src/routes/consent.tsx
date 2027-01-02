import { createFileRoute, redirect } from "@tanstack/react-router";
import { z } from "zod";

import { AuthLayout } from "@/features/auth/auth-layout";
import { Consent } from "@/features/oauth/consent";
import { authClient } from "@/lib/auth-client";

export const Route = createFileRoute("/consent")({
	// The rest of the query is signed, and stays in the address for Better Auth.
	validateSearch: z.looseObject({
		client_id: z.string().catch(""),
		redirect_uri: z.url().catch(""),
		scope: z.string().catch(""),
	}),
	beforeLoad: async ({ search }) => {
		const session = await authClient.getSession();
		if (!session.data || !search.client_id || !search.redirect_uri) {
			throw redirect({ to: "/login" });
		}
	},
	component: RouteComponent,
});

function RouteComponent() {
	const { client_id, redirect_uri, scope } = Route.useSearch();
	return (
		<AuthLayout>
			<Consent clientId={client_id} redirectUri={redirect_uri} scope={scope} />
		</AuthLayout>
	);
}
