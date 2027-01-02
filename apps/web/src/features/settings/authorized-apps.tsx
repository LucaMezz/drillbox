import { Button } from "@drillbox/ui/components/button";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { ConfirmDialog } from "@/components/confirm-dialog";
import { QueryView } from "@/components/query-view";
import { orpc } from "@/utils/orpc";

import { accessLabel, permissionsOf } from "./permissions";
import { SettingsCard } from "./settings-section";

export function AuthorizedApps() {
	const queryClient = useQueryClient();
	const apps = useQuery(orpc.connectedApps.list.queryOptions());
	const disconnect = useMutation(
		orpc.connectedApps.disconnect.mutationOptions({
			onSuccess: () =>
				queryClient.invalidateQueries({
					queryKey: orpc.connectedApps.list.queryKey(),
				}),
		}),
	);
	const [leaving, setLeaving] = useState<{ clientId: string; name: string }>();

	function close() {
		setLeaving(undefined);
		disconnect.reset();
	}

	return (
		<SettingsCard
			title="Signed-in apps"
			description="Apps you let in when they asked you to sign in."
		>
			<QueryView query={apps}>
				{(list) =>
					list.length === 0 ? (
						<p className="text-muted-foreground">No apps have signed in.</p>
					) : (
						<ul className="divide-y">
							{list.map((app) => (
								<li
									key={app.clientId}
									className="flex items-center justify-between gap-4 py-3"
								>
									<div className="flex min-w-0 flex-col gap-1">
										<span className="truncate font-medium">{app.name}</span>
										<span className="text-muted-foreground">
											{accessLabel(permissionsOf(app.scopes))}
											{" · "}
											Connected {app.connectedAt.toLocaleDateString()}
										</span>
									</div>
									<Button
										variant="outline"
										aria-label={`Disconnect ${app.name}`}
										onClick={() => setLeaving(app)}
									>
										Disconnect
									</Button>
								</li>
							))}
						</ul>
					)
				}
			</QueryView>
			<ConfirmDialog
				open={leaving !== undefined}
				title={`Disconnect ${leaving?.name ?? "app"}?`}
				description="The app loses access at once. It can ask you to sign in again."
				confirmLabel="Disconnect"
				pending={disconnect.isPending}
				error={disconnect.error}
				onConfirm={() =>
					leaving &&
					disconnect.mutate(
						{ clientId: leaving.clientId },
						{ onSuccess: close },
					)
				}
				onClose={close}
			/>
		</SettingsCard>
	);
}
