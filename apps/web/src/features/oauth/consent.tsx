import { Button } from "@drillbox/ui/components/button";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useState } from "react";

import { ErrorAlert } from "@/components/error-alert";
import { AuthHeading } from "@/features/auth/parts";
import { PermissionList } from "@/features/settings/permission-list";
import { permissionChoices } from "@/features/settings/permissions";
import { authClient } from "@/lib/auth-client";
import { unwrap } from "@/lib/auth-result";

export function Consent({
	clientId,
	redirectUri,
	scope,
}: {
	clientId: string;
	redirectUri: string;
	scope: string;
}) {
	const requested = scope.split(" ");
	const offered = permissionChoices.filter(({ id }) => requested.includes(id));
	const [chosen, setChosen] = useState(() => offered.map(({ id }) => id));
	const client = useQuery({
		queryKey: ["oauth-client", clientId],
		queryFn: () =>
			unwrap(
				authClient.oauth2.publicClient({ query: { client_id: clientId } }),
			),
	});
	// The client follows the answer back to the app.
	const answer = useMutation({
		mutationFn: (input: { accept: boolean; scope?: string }) =>
			unwrap(authClient.oauth2.consent(input)),
	});
	const name = client.data?.client_name ?? "An app";
	const destination = new URL(redirectUri);

	function allow() {
		const refused = offered
			.map(({ id }) => id)
			.filter((id) => !chosen.includes(id));
		answer.mutate({
			accept: true,
			scope: requested.filter((item) => !refused.includes(item)).join(" "),
		});
	}

	return (
		<>
			<AuthHeading title="Connect an app">
				{name} wants to use your account.
			</AuthHeading>
			<ErrorAlert error={client.error ?? answer.error} />
			<p className="text-muted-foreground text-sm">
				Apps choose their own names. Only continue if you started this, and you
				expect the answer to go to{" "}
				<code className="text-foreground font-mono break-all">
					{destination.host || redirectUri}
				</code>
				.
			</p>
			<PermissionList
				choices={offered}
				value={chosen}
				onChange={setChosen}
				error={chosen.length === 0 ? "Choose at least one" : undefined}
			/>
			<div className="flex justify-end gap-2">
				<Button
					variant="outline"
					disabled={answer.isPending}
					onClick={() => answer.mutate({ accept: false })}
				>
					Deny
				</Button>
				<Button
					disabled={answer.isPending || chosen.length === 0 || !client.data}
					onClick={allow}
				>
					Allow
				</Button>
			</div>
		</>
	);
}
