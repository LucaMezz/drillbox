import { Button } from "@drillbox/ui/components/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogTitle,
} from "@drillbox/ui/components/dialog";
import { useForm } from "@tanstack/react-form";
import { QRCodeSVG } from "qrcode.react";
import type { ReactNode } from "react";
import { z } from "zod";

import { CopyButton } from "@/components/copy-field";
import { ErrorAlert } from "@/components/error-alert";
import { Form } from "@/components/form";
import { TextField } from "@/components/text-field";
import { requiredPasswordSchema } from "@/lib/validation";

import {
	useConfirmTwoFactor,
	useDisableTwoFactor,
	useNewRecoveryCodes,
	useStartTwoFactor,
} from "./security-mutations";

type Closable = { onClose: () => void };

export function SetUpTwoFactorDialog({ onClose }: Closable) {
	const start = useStartTwoFactor();
	const confirm = useConfirmTwoFactor();

	return (
		<TwoFactorDialog title="Set up two-factor" onClose={onClose}>
			{!start.data ? (
				<PasswordStep
					description="Confirm your password to start."
					submitLabel="Continue"
					pending={start.isPending}
					error={start.error}
					onSubmit={start.mutate}
					onClose={onClose}
				/>
			) : confirm.isSuccess ? (
				<RecoveryCodes codes={start.data.recoveryCodes} onClose={onClose} />
			) : (
				<ScanStep
					uri={start.data.uri}
					pending={confirm.isPending}
					error={confirm.error}
					onSubmit={confirm.mutate}
					onClose={onClose}
				/>
			)}
		</TwoFactorDialog>
	);
}

export function DisableTwoFactorDialog({ onClose }: Closable) {
	const disable = useDisableTwoFactor();
	return (
		<TwoFactorDialog title="Turn off two-factor?" onClose={onClose}>
			<PasswordStep
				description="Your password alone will be enough to sign in."
				submitLabel="Turn off"
				pending={disable.isPending}
				error={disable.error}
				onSubmit={(password) =>
					disable.mutate(password, { onSuccess: onClose })
				}
				onClose={onClose}
			/>
		</TwoFactorDialog>
	);
}

export function NewRecoveryCodesDialog({ onClose }: Closable) {
	const create = useNewRecoveryCodes();
	return (
		<TwoFactorDialog title="New recovery codes" onClose={onClose}>
			{create.data ? (
				<RecoveryCodes codes={create.data} onClose={onClose} />
			) : (
				<PasswordStep
					description="The codes you have now will stop working."
					submitLabel="Create codes"
					pending={create.isPending}
					error={create.error}
					onSubmit={create.mutate}
					onClose={onClose}
				/>
			)}
		</TwoFactorDialog>
	);
}

function TwoFactorDialog({
	title,
	onClose,
	children,
}: Closable & { title: string; children: ReactNode }) {
	return (
		// A click outside must not lose recovery codes that are shown once.
		<Dialog
			open
			disablePointerDismissal
			onOpenChange={(next) => !next && onClose()}
		>
			<DialogContent>
				<DialogTitle>{title}</DialogTitle>
				{children}
			</DialogContent>
		</Dialog>
	);
}

type StepProps = Closable & {
	pending: boolean;
	error: Error | null;
	onSubmit: (value: string) => void;
};

function PasswordStep({
	description,
	submitLabel,
	pending,
	error,
	onSubmit,
	onClose,
}: StepProps & { description: string; submitLabel: string }) {
	const form = useForm({
		defaultValues: { password: "" },
		validators: { onSubmit: z.object({ password: requiredPasswordSchema }) },
		onSubmit: ({ value }) => onSubmit(value.password),
	});
	return (
		<>
			<DialogDescription>{description}</DialogDescription>
			<Form onSubmit={form.handleSubmit}>
				<ErrorAlert error={error} />
				<form.Field name="password">
					{(field) => (
						<TextField
							field={field}
							label="Password"
							type="password"
							autoComplete="current-password"
						/>
					)}
				</form.Field>
				<StepFooter
					submitLabel={submitLabel}
					pending={pending}
					onClose={onClose}
				/>
			</Form>
		</>
	);
}

function ScanStep({
	uri,
	pending,
	error,
	onSubmit,
	onClose,
}: StepProps & { uri: string }) {
	const form = useForm({
		defaultValues: { code: "" },
		validators: {
			onSubmit: z.object({
				code: z
					.string()
					.trim()
					.regex(/^\d{6}$/, "Enter the 6-digit code"),
			}),
		},
		onSubmit: ({ value }) => onSubmit(value.code.trim()),
	});
	return (
		<>
			<DialogDescription>
				Scan this with your authenticator app, or enter the key by hand. Then
				enter the code it shows.
			</DialogDescription>
			{/* Always dark on white: many scanners cannot read an inverted code. */}
			<div className="self-center rounded-lg bg-white p-3">
				<QRCodeSVG value={uri} size={176} title="QR code for your app" />
			</div>
			<code className="bg-muted rounded-lg p-2 text-center font-mono text-sm break-all">
				{new URL(uri).searchParams.get("secret")}
			</code>
			<Form onSubmit={form.handleSubmit}>
				<ErrorAlert error={error} />
				<form.Field name="code">
					{(field) => (
						<TextField
							field={field}
							label="Code"
							inputMode="numeric"
							autoComplete="one-time-code"
						/>
					)}
				</form.Field>
				<StepFooter submitLabel="Turn on" pending={pending} onClose={onClose} />
			</Form>
		</>
	);
}

function StepFooter({
	submitLabel,
	pending,
	onClose,
}: Closable & { submitLabel: string; pending: boolean }) {
	return (
		<DialogFooter>
			<Button type="button" variant="outline" onClick={onClose}>
				Cancel
			</Button>
			<Button type="submit" disabled={pending}>
				{submitLabel}
			</Button>
		</DialogFooter>
	);
}

function RecoveryCodes({ codes, onClose }: Closable & { codes: string[] }) {
	return (
		<>
			<DialogDescription>
				Save these recovery codes somewhere safe. Each one signs you in once if
				you lose your device. They are not shown again.
			</DialogDescription>
			<ul className="bg-muted grid grid-cols-2 gap-2 rounded-lg p-4 text-center font-mono text-sm">
				{codes.map((code) => (
					<li key={code}>{code}</li>
				))}
			</ul>
			<DialogFooter>
				<CopyButton text={codes.join("\n")} />
				<Button onClick={onClose}>Done</Button>
			</DialogFooter>
		</>
	);
}
