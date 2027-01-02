import { Alert } from "@drillbox/ui/components/alert";
import { Button } from "@drillbox/ui/components/button";
import { useForm } from "@tanstack/react-form";
import { useState } from "react";
import { z } from "zod";

import { ConfirmDialog } from "@/components/confirm-dialog";
import { ErrorAlert } from "@/components/error-alert";
import { Form } from "@/components/form";
import { QueryView } from "@/components/query-view";
import { TextField } from "@/components/text-field";
import type { InstanceConfig } from "@/lib/instance";
import {
	emailSchema,
	nameSchema,
	requiredPasswordSchema,
} from "@/lib/validation";

import type { AccountFailure } from "./account-failure";
import {
	type User,
	useChangeEmail,
	useDeleteAccount,
	useLinkProvider,
	useSignInMethods,
	useUnlink,
	useUpdateName,
} from "./accounts";
import { SettingsCard, SettingsPage } from "./settings-section";
import { canUnlink, isPassword } from "./sign-in-methods";

export function AccountSettings({
	config,
	user,
	failure,
}: {
	config: InstanceConfig;
	user: User;
	/** What the user was doing when a link or provider sent them back with an error. */
	failure?: AccountFailure | undefined;
}) {
	const messageFor = (flow: AccountFailure["flow"]) =>
		failure?.flow === flow ? failure.message : undefined;

	return (
		<SettingsPage title="Account">
			<NameCard name={user.name} />
			<EmailCard
				email={user.email}
				canChange={config.email}
				failure={messageFor("emailChange")}
			/>
			<SignInMethodsCard config={config} failure={messageFor("link")} />
			{config.accountDeletion && <DeleteAccountCard email={user.email} />}
		</SettingsPage>
	);
}

function NameCard({ name }: { name: string }) {
	const update = useUpdateName();
	const form = useForm({
		defaultValues: { name },
		validators: { onSubmit: z.object({ name: nameSchema }) },
		onSubmit: ({ value }) => update.mutate(value.name.trim()),
	});

	return (
		<SettingsCard title="Profile">
			<Form onSubmit={form.handleSubmit}>
				<ErrorAlert error={update.error} />
				{update.isSuccess && <Alert>Name saved.</Alert>}
				<form.Field name="name">
					{(field) => (
						<TextField field={field} label="Name" autoComplete="name" />
					)}
				</form.Field>
				<Button
					type="submit"
					className="self-start"
					disabled={update.isPending}
				>
					Save name
				</Button>
			</Form>
		</SettingsCard>
	);
}

function EmailCard({
	email,
	canChange,
	failure,
}: {
	email: string;
	canChange: boolean;
	failure: string | undefined;
}) {
	return (
		<SettingsCard title="Email" description={email}>
			{canChange ? (
				<ChangeEmail failure={failure} />
			) : (
				<p className="text-muted-foreground">
					This server cannot send email, so the address cannot be changed.
				</p>
			)}
		</SettingsCard>
	);
}

function ChangeEmail({ failure }: { failure: string | undefined }) {
	const change = useChangeEmail();
	const form = useForm({
		defaultValues: { newEmail: "" },
		validators: { onSubmit: z.object({ newEmail: emailSchema }) },
		onSubmit: ({ value }) => change.mutate(value.newEmail),
	});

	return (
		<Form onSubmit={form.handleSubmit}>
			{failure && change.isIdle && (
				<Alert variant="destructive">{failure}</Alert>
			)}
			<ErrorAlert error={change.error} />
			{change.isSuccess && (
				<Alert>Open the link we sent to finish changing your email.</Alert>
			)}
			<form.Field name="newEmail">
				{(field) => (
					<TextField
						field={field}
						label="New email"
						type="email"
						autoComplete="email"
					/>
				)}
			</form.Field>
			<Button type="submit" className="self-start" disabled={change.isPending}>
				Change email
			</Button>
		</Form>
	);
}

function SignInMethodsCard({
	config,
	failure,
}: {
	config: InstanceConfig;
	failure: string | undefined;
}) {
	const providers = config.ssoProviders;
	const methods = useSignInMethods();
	const link = useLinkProvider();
	const unlink = useUnlink();
	const [unlinking, setUnlinking] = useState<{ id: string; name: string }>();

	function close() {
		setUnlinking(undefined);
		unlink.reset();
	}

	return (
		<SettingsCard
			title="Sign-in methods"
			description="The ways you can sign in to this account."
		>
			{failure && !link.isPending && (
				<Alert variant="destructive">{failure}</Alert>
			)}
			<ErrorAlert error={link.error} />
			<QueryView query={methods}>
				{(linked) => (
					<ul className="divide-y">
						{linked.map((method) => {
							const name = isPassword(method)
								? "Password"
								: (providers.find(({ id }) => id === method.providerId)?.name ??
									method.providerId);
							return (
								<li
									key={method.id}
									className="flex min-h-13 items-center justify-between gap-4 py-2"
								>
									<span className="font-medium">{name}</span>
									{canUnlink(method, linked, config) && (
										<Button
											variant="outline"
											onClick={() => setUnlinking({ id: method.id, name })}
										>
											Unlink {name}
										</Button>
									)}
								</li>
							);
						})}
						{providers
							.filter(
								({ id }) => !linked.some(({ providerId }) => providerId === id),
							)
							.map(({ id, name }) => (
								<li
									key={id}
									className="flex min-h-13 items-center justify-between gap-4 py-2"
								>
									<span className="text-muted-foreground">{name}</span>
									<Button
										variant="outline"
										disabled={link.isPending}
										onClick={() => link.mutate(id)}
									>
										Link {name}
									</Button>
								</li>
							))}
					</ul>
				)}
			</QueryView>
			<ConfirmDialog
				open={unlinking !== undefined}
				title={`Unlink ${unlinking?.name ?? "provider"}?`}
				description="You will not be able to sign in with it until you link it again."
				confirmLabel="Unlink"
				pending={unlink.isPending}
				error={unlink.error}
				onConfirm={() =>
					unlinking && unlink.mutate(unlinking.id, { onSuccess: close })
				}
				onClose={close}
			/>
		</SettingsCard>
	);
}

function DeleteAccountCard({ email }: { email: string }) {
	const methods = useSignInMethods();
	const [open, setOpen] = useState(false);

	return (
		<SettingsCard
			title="Delete account"
			description="Removes your account, settings and access keys for good."
		>
			<Button
				variant="destructive"
				className="self-start"
				disabled={!methods.data}
				onClick={() => setOpen(true)}
			>
				Delete account
			</Button>
			{open && (
				<DeleteAccountDialog
					email={email}
					hasPassword={methods.data?.some(isPassword) ?? false}
					onClose={() => setOpen(false)}
				/>
			)}
		</SettingsCard>
	);
}

function DeleteAccountDialog({
	email,
	hasPassword,
	onClose,
}: {
	email: string;
	hasPassword: boolean;
	onClose: () => void;
}) {
	const deletion = useDeleteAccount();
	const form = useForm({
		defaultValues: { proof: "" },
		validators: {
			onSubmit: z.object({
				proof: hasPassword
					? requiredPasswordSchema
					: z
							.string()
							.refine(
								(value) => value.trim().toLowerCase() === email.toLowerCase(),
								"Enter the email address of this account",
							),
			}),
		},
		onSubmit: ({ value }) =>
			deletion.mutate(hasPassword ? value.proof : undefined),
	});

	return (
		<ConfirmDialog
			open
			title="Delete your account?"
			description="This cannot be undone. Your settings and access keys are removed too."
			confirmLabel="Delete account"
			pending={deletion.isPending}
			error={deletion.error}
			onConfirm={form.handleSubmit}
			onClose={onClose}
		>
			<form.Field name="proof">
				{(field) =>
					hasPassword ? (
						<TextField
							field={field}
							label="Password"
							type="password"
							autoComplete="current-password"
						/>
					) : (
						<TextField
							field={field}
							label="Your email address"
							type="email"
							autoComplete="off"
							placeholder={email}
						/>
					)
				}
			</form.Field>
		</ConfirmDialog>
	);
}
