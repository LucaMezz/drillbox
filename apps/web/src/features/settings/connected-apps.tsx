import { Badge } from "@drillbox/ui/components/badge";
import { Button } from "@drillbox/ui/components/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogTitle,
} from "@drillbox/ui/components/dialog";
import { useForm } from "@tanstack/react-form";
import { useState } from "react";
import { z } from "zod";

import { ConfirmDialog } from "@/components/confirm-dialog";
import { CopyField } from "@/components/copy-field";
import { ErrorAlert } from "@/components/error-alert";
import { Form } from "@/components/form";
import { QueryView } from "@/components/query-view";
import { TextField } from "@/components/text-field";
import { pageUrl } from "@/lib/page-url";

import {
	type AccessKey,
	isExpired,
	useAccessKeys,
	useCreateAccessKey,
	useRevokeAccessKey,
} from "./access-keys";
import { AuthorizedApps } from "./authorized-apps";
import { PermissionList } from "./permission-list";
import { accessLabel, permissionsFor } from "./permissions";
import { SelectRow } from "./preference-rows";
import { SettingsCard, SettingsPage } from "./settings-section";

export function ConnectedAppsSettings({ appSignIn }: { appSignIn: boolean }) {
	return (
		<SettingsPage title="Connected apps">
			<SettingsCard
				title="MCP server"
				description={
					appSignIn
						? "Add this address to an app that supports MCP. It asks you to sign in, or takes an access key as its bearer token."
						: "Add this address to an app that supports MCP, with an access key as its bearer token."
				}
			>
				<CopyField label="MCP server URL" value={pageUrl("/mcp")} />
			</SettingsCard>
			{appSignIn && <AuthorizedApps />}
			<AccessKeysCard />
		</SettingsPage>
	);
}

function AccessKeysCard() {
	const keys = useAccessKeys();
	const revoke = useRevokeAccessKey();
	const [creating, setCreating] = useState(false);
	const [revoking, setRevoking] = useState<AccessKey>();

	function closeRevoke() {
		setRevoking(undefined);
		revoke.reset();
	}

	return (
		<SettingsCard
			title="Access keys"
			description="An app with a key can use your account until you revoke it."
		>
			<QueryView query={keys}>
				{(list) =>
					list.length === 0 ? (
						<p className="text-muted-foreground">No access keys yet.</p>
					) : (
						<ul className="divide-y">
							{list.map((key) => (
								<KeyItem
									key={key.id}
									accessKey={key}
									onRevoke={() => setRevoking(key)}
								/>
							))}
						</ul>
					)
				}
			</QueryView>
			<Button className="self-start" onClick={() => setCreating(true)}>
				Create access key
			</Button>
			{creating && <CreateKeyDialog onClose={() => setCreating(false)} />}
			<ConfirmDialog
				open={revoking !== undefined}
				title={`Revoke ${revoking?.name ?? "key"}?`}
				description="Apps that use this key lose access at once. This cannot be undone."
				confirmLabel="Revoke"
				pending={revoke.isPending}
				error={revoke.error}
				onConfirm={() =>
					revoking &&
					revoke.mutate({ id: revoking.id }, { onSuccess: closeRevoke })
				}
				onClose={closeRevoke}
			/>
		</SettingsCard>
	);
}

function KeyItem({
	accessKey,
	onRevoke,
}: {
	accessKey: AccessKey;
	onRevoke: () => void;
}) {
	const { name, prefix, permissions, lastUsedAt, expiresAt } = accessKey;
	return (
		<li className="flex items-center justify-between gap-4 py-3">
			<div className="flex min-w-0 flex-col gap-1">
				<span className="flex flex-wrap items-center gap-2 font-medium">
					<span className="truncate">{name}</span>
					<Badge>{accessLabel(permissions)}</Badge>
					{isExpired(accessKey) && <Badge>Expired</Badge>}
				</span>
				<span className="text-muted-foreground">
					<code className="font-mono">{prefix}…</code>
					{" · "}
					{lastUsedAt
						? `Used ${lastUsedAt.toLocaleDateString()}`
						: "Never used"}
					{" · "}
					{expiresAt
						? `Expires ${expiresAt.toLocaleDateString()}`
						: "Does not expire"}
				</span>
			</div>
			<Button
				variant="outline"
				aria-label={`Revoke ${name}`}
				onClick={onRevoke}
			>
				Revoke
			</Button>
		</li>
	);
}

const accessOptions = [
	{ value: "read", label: "Read only" },
	{ value: "full", label: "Full access" },
	{ value: "custom", label: "Custom" },
] as const;

const neverExpires = 0;
const expiryOptions = [
	{ value: 30, label: "In 30 days" },
	{ value: 90, label: "In 90 days" },
	{ value: 365, label: "In a year" },
	{ value: neverExpires, label: "Never" },
];

const newKeySchema = z
	.object({
		name: z
			.string()
			.trim()
			.min(1, "Enter a name")
			.max(64, "Use at most 64 characters"),
		access: z.enum(["read", "full", "custom"]),
		chosen: z.array(z.string()),
		expiresInDays: z.number(),
	})
	.refine(({ access, chosen }) => access !== "custom" || chosen.length > 0, {
		error: "Choose at least one",
		path: ["chosen"],
	});

const newKey: z.infer<typeof newKeySchema> = {
	name: "",
	access: "read",
	chosen: [],
	expiresInDays: 90,
};

function CreateKeyDialog({ onClose }: { onClose: () => void }) {
	const create = useCreateAccessKey();
	const form = useForm({
		defaultValues: newKey,
		validators: { onSubmit: newKeySchema },
		onSubmit: ({ value: { name, access, chosen, expiresInDays } }) =>
			create.mutate({
				name: name.trim(),
				permissions: permissionsFor(access, chosen),
				expiresInDays:
					expiresInDays === neverExpires ? undefined : expiresInDays,
			}),
	});

	return (
		// The key is shown once, so neither a click outside nor closing the dialog
		// while the server makes it may lose it.
		<Dialog
			open
			disablePointerDismissal
			onOpenChange={(next) => !next && !create.isPending && onClose()}
		>
			<DialogContent>
				{create.data ? (
					<>
						<DialogTitle>Copy your access key</DialogTitle>
						<DialogDescription>
							It is not shown again. If you lose it, revoke it and create a new
							one.
						</DialogDescription>
						<CopyField label="Access key" value={create.data.token} />
						<DialogFooter>
							<Button onClick={onClose}>Done</Button>
						</DialogFooter>
					</>
				) : (
					<>
						<DialogTitle>Create access key</DialogTitle>
						<DialogDescription>
							Use one key per app, so that you can revoke them separately.
						</DialogDescription>
						<Form onSubmit={form.handleSubmit}>
							<ErrorAlert error={create.error} />
							<form.Field name="name">
								{(field) => (
									<TextField
										field={field}
										label="Name"
										autoComplete="off"
										placeholder="Claude on my laptop"
									/>
								)}
							</form.Field>
							<form.Field name="access">
								{(field) => (
									<SelectRow
										label="Access"
										value={field.state.value}
										options={accessOptions}
										onChange={field.handleChange}
									/>
								)}
							</form.Field>
							<form.Subscribe selector={({ values }) => values.access}>
								{(access) =>
									access === "custom" && (
										<form.Field name="chosen">
											{(field) => (
												<PermissionList
													value={field.state.value}
													onChange={field.handleChange}
													error={field.state.meta.errors[0]?.message}
												/>
											)}
										</form.Field>
									)
								}
							</form.Subscribe>
							<form.Field name="expiresInDays">
								{(field) => (
									<SelectRow
										label="Expires"
										value={field.state.value}
										options={expiryOptions}
										onChange={field.handleChange}
									/>
								)}
							</form.Field>
							<DialogFooter>
								<Button
									type="button"
									variant="outline"
									disabled={create.isPending}
									onClick={onClose}
								>
									Cancel
								</Button>
								<Button type="submit" disabled={create.isPending}>
									Create key
								</Button>
							</DialogFooter>
						</Form>
					</>
				)}
			</DialogContent>
		</Dialog>
	);
}
