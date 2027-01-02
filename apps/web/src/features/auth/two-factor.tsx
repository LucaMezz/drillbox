import { Button } from "@drillbox/ui/components/button";
import { Checkbox } from "@drillbox/ui/components/checkbox";
import { Label } from "@drillbox/ui/components/label";
import { useForm } from "@tanstack/react-form";
import { LockIcon } from "lucide-react";
import { useState } from "react";
import { z } from "zod";

import { ErrorAlert } from "@/components/error-alert";
import { Form } from "@/components/form";
import { TextField } from "@/components/text-field";

import { type SecondFactor, useVerifySecondFactor } from "./mutations";
import { AuthFooter, AuthHeading, textLinkClass } from "./parts";

const methods = {
	app: {
		help: "Enter the 6-digit code from your authenticator app.",
		label: "Code",
		inputMode: "numeric",
		schema: z
			.string()
			.trim()
			.regex(/^\d{6}$/, "Enter the 6-digit code"),
		other: "recovery",
		switchText: "Lost your device?",
		switchLabel: "Use a recovery code",
	},
	recovery: {
		help: "Enter one of the recovery codes you saved. Each works once.",
		label: "Recovery code",
		inputMode: "text",
		schema: z.string().trim().min(1, "Enter a recovery code"),
		other: "app",
		switchText: "Have your device?",
		switchLabel: "Use your authenticator app",
	},
} as const;

export function TwoFactor() {
	const [method, setMethod] = useState<SecondFactor["method"]>("app");
	const verify = useVerifySecondFactor();
	const { help, other, switchText, switchLabel } = methods[method];

	return (
		<>
			<AuthHeading icon={LockIcon} title="Two-factor code">
				{help}
			</AuthHeading>
			<ErrorAlert error={verify.error} />
			<CodeForm
				key={method}
				method={method}
				pending={verify.isPending}
				onSubmit={verify.mutate}
			/>
			<p className="text-muted-foreground flex justify-center gap-1 text-sm">
				{switchText}
				<button
					type="button"
					className={textLinkClass}
					onClick={() => {
						verify.reset();
						setMethod(other);
					}}
				>
					{switchLabel}
				</button>
			</p>
			<AuthFooter to="/login" label="Back to sign in" />
		</>
	);
}

function CodeForm({
	method,
	pending,
	onSubmit,
}: {
	method: SecondFactor["method"];
	pending: boolean;
	onSubmit: (input: SecondFactor) => void;
}) {
	const { label, inputMode, schema } = methods[method];
	const form = useForm({
		defaultValues: { code: "", trustDevice: false },
		validators: {
			onSubmit: z.object({ code: schema, trustDevice: z.boolean() }),
		},
		onSubmit: ({ value }) =>
			onSubmit({ ...value, method, code: value.code.trim() }),
	});

	return (
		<Form onSubmit={form.handleSubmit}>
			<form.Field name="code">
				{(field) => (
					<TextField
						field={field}
						label={label}
						inputMode={inputMode}
						autoComplete="one-time-code"
						autoFocus
						className="text-center font-mono tracking-widest"
					/>
				)}
			</form.Field>
			<form.Field name="trustDevice">
				{(field) => (
					<Label>
						<Checkbox
							checked={field.state.value}
							onCheckedChange={field.handleChange}
						/>
						Trust this device for 30 days
					</Label>
				)}
			</form.Field>
			<Button type="submit" disabled={pending}>
				Verify
			</Button>
		</Form>
	);
}
