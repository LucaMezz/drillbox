import { Alert } from "@drillbox/ui/components/alert";
import { Badge } from "@drillbox/ui/components/badge";
import { Button } from "@drillbox/ui/components/button";
import { useForm } from "@tanstack/react-form";
import { useState } from "react";
import { z } from "zod";

import { ConfirmDialog } from "@/components/confirm-dialog";
import { ErrorAlert } from "@/components/error-alert";
import { Form } from "@/components/form";
import { QueryView } from "@/components/query-view";
import { TextField } from "@/components/text-field";
import { useRequestPasswordReset } from "@/features/auth/mutations";
import type { InstanceConfig } from "@/lib/instance";
import { describeUserAgent } from "@/lib/user-agent";
import {
	confirmedPasswordShape,
	passwordsDiffer,
	passwordsMatch,
	requiredPasswordSchema,
} from "@/lib/validation";

import { type User, useSignInMethods } from "./accounts";
import {
	useChangePassword,
	useRevokeSessions,
	useSessions,
} from "./security-mutations";
import { SettingsCard, SettingsPage } from "./settings-section";
import { isPassword } from "./sign-in-methods";
import {
	DisableTwoFactorDialog,
	NewRecoveryCodesDialog,
	SetUpTwoFactorDialog,
} from "./two-factor-dialogs";

export function SecuritySettings({
	config,
	user,
	currentSessionId,
}: {
	config: InstanceConfig;
	user: User;
	currentSessionId: string;
}) {
	const methods = useSignInMethods();
	return (
		<SettingsPage title="Security">
			{config.passwordLogin && (
				<QueryView query={methods}>
					{(linked) =>
						linked.some(isPassword) ? (
							<>
								<ChangePasswordCard minLength={config.minPasswordLength} />
								<TwoFactorCard enabled={user.twoFactorEnabled ?? false} />
							</>
						) : (
							<SetPasswordCard email={user.email} canSend={config.email} />
						)
					}
				</QueryView>
			)}
			<SessionsCard currentSessionId={currentSessionId} />
		</SettingsPage>
	);
}

function ChangePasswordCard({ minLength }: { minLength: number }) {
	const change = useChangePassword();
	const form = useForm({
		defaultValues: {
			currentPassword: "",
			newPassword: "",
			confirmPassword: "",
		},
		validators: {
			onSubmit: z
				.object({
					currentPassword: requiredPasswordSchema,
					...confirmedPasswordShape(minLength),
				})
				.refine(passwordsMatch, passwordsDiffer),
		},
		onSubmit: ({ value: { currentPassword, newPassword } }) =>
			change.mutate(
				{ currentPassword, newPassword },
				{ onSuccess: () => form.reset() },
			),
	});

	return (
		<SettingsCard
			title="Password"
			description="Changing it signs out your other devices."
		>
			<Form onSubmit={form.handleSubmit}>
				<ErrorAlert error={change.error} />
				{change.isSuccess && (
					<Alert>Password changed. Other devices are signed out.</Alert>
				)}
				<form.Field name="currentPassword">
					{(field) => (
						<TextField
							field={field}
							label="Current password"
							type="password"
							autoComplete="current-password"
						/>
					)}
				</form.Field>
				<form.Field name="newPassword">
					{(field) => (
						<TextField
							field={field}
							label="New password"
							type="password"
							autoComplete="new-password"
						/>
					)}
				</form.Field>
				<form.Field name="confirmPassword">
					{(field) => (
						<TextField
							field={field}
							label="Confirm password"
							type="password"
							autoComplete="new-password"
						/>
					)}
				</form.Field>
				<Button
					type="submit"
					className="self-start"
					disabled={change.isPending}
				>
					Change password
				</Button>
			</Form>
		</SettingsCard>
	);
}

function SetPasswordCard({
	email,
	canSend,
}: {
	email: string;
	canSend: boolean;
}) {
	const request = useRequestPasswordReset();
	return (
		<SettingsCard
			title="Password"
			description="You sign in through a provider and have no password here. Two-factor codes protect password sign-in only."
		>
			{canSend ? (
				<>
					<ErrorAlert error={request.error} />
					{request.isSuccess && (
						<Alert>We sent a link to {email}. Open it to set a password.</Alert>
					)}
					<Button
						variant="outline"
						className="self-start"
						disabled={request.isPending}
						onClick={() => request.mutate(email)}
					>
						Email me a link
					</Button>
				</>
			) : (
				<p className="text-muted-foreground">
					This server cannot send email, so a password cannot be set.
				</p>
			)}
		</SettingsCard>
	);
}

const twoFactorDialogs = {
	setUp: SetUpTwoFactorDialog,
	disable: DisableTwoFactorDialog,
	newCodes: NewRecoveryCodesDialog,
};

function TwoFactorCard({ enabled }: { enabled: boolean }) {
	const [open, setOpen] = useState<keyof typeof twoFactorDialogs>();
	const OpenDialog = open && twoFactorDialogs[open];

	return (
		<SettingsCard
			title="Two-factor authentication"
			description="Ask for a code from your authenticator app when you sign in with your password."
		>
			{enabled ? (
				<div className="flex flex-wrap items-center gap-2">
					<Badge>On</Badge>
					<Button variant="outline" onClick={() => setOpen("newCodes")}>
						New recovery codes
					</Button>
					<Button variant="destructive" onClick={() => setOpen("disable")}>
						Turn off
					</Button>
				</div>
			) : (
				<Button className="self-start" onClick={() => setOpen("setUp")}>
					Set up two-factor
				</Button>
			)}
			{OpenDialog && <OpenDialog onClose={() => setOpen(undefined)} />}
		</SettingsCard>
	);
}

function SessionsCard({ currentSessionId }: { currentSessionId: string }) {
	const sessions = useSessions();
	const revoke = useRevokeSessions();
	/** No token stands for every other device. */
	const [target, setTarget] = useState<{ name: string; token?: string }>();

	function close() {
		setTarget(undefined);
		revoke.reset();
	}

	return (
		<SettingsCard
			title="Active sessions"
			description="Devices that are signed in to your account."
		>
			<QueryView query={sessions}>
				{(list) => (
					<>
						<ul className="divide-y">
							{list.map(({ id, token, userAgent, ipAddress, updatedAt }) => {
								const name = describeUserAgent(userAgent);
								return (
									<li
										key={id}
										className="flex items-center justify-between gap-4 py-3"
									>
										<div className="flex flex-col gap-1">
											<span className="font-medium">{name}</span>
											<span className="text-muted-foreground">
												{ipAddress && `${ipAddress} · `}
												Active {new Date(updatedAt).toLocaleDateString()}
											</span>
										</div>
										{id === currentSessionId ? (
											<Badge>This device</Badge>
										) : (
											<Button
												variant="outline"
												aria-label={`Sign out ${name}`}
												onClick={() => setTarget({ name, token })}
											>
												Sign out
											</Button>
										)}
									</li>
								);
							})}
						</ul>
						{list.length > 1 && (
							<Button
								variant="outline"
								className="self-start"
								onClick={() => setTarget({ name: "all other devices" })}
							>
								Sign out other devices
							</Button>
						)}
					</>
				)}
			</QueryView>
			<ConfirmDialog
				open={target !== undefined}
				title={`Sign out ${target?.name ?? "device"}?`}
				description="Whoever uses it will have to sign in again."
				confirmLabel="Sign out"
				pending={revoke.isPending}
				error={revoke.error}
				onConfirm={() =>
					target && revoke.mutate(target.token, { onSuccess: close })
				}
				onClose={close}
			/>
		</SettingsCard>
	);
}
