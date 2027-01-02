import { Button } from "@drillbox/ui/components/button";
import { useForm } from "@tanstack/react-form";
import { ClockIcon } from "lucide-react";
import { z } from "zod";

import { ErrorAlert } from "@/components/error-alert";
import { Form } from "@/components/form";
import { TextField } from "@/components/text-field";
import { AuthError } from "@/lib/auth-result";
import type { InstanceConfig } from "@/lib/instance";
import {
	confirmedPasswordShape,
	passwordsDiffer,
	passwordsMatch,
} from "@/lib/validation";

import { useResetPassword } from "./mutations";
import { AuthFooter, AuthHeading } from "./parts";

/** `token` comes from the link in the email. It is missing when the link has expired. */
export function ResetPassword({
	config,
	token,
}: {
	config: InstanceConfig;
	token?: string;
}) {
	return token ? (
		<NewPassword minLength={config.minPasswordLength} token={token} />
	) : (
		<ExpiredLink />
	);
}

function NewPassword({
	minLength,
	token,
}: {
	minLength: number;
	token: string;
}) {
	const reset = useResetPassword(token);
	const form = useForm({
		defaultValues: { newPassword: "", confirmPassword: "" },
		validators: {
			onSubmit: z
				.object(confirmedPasswordShape(minLength))
				.refine(passwordsMatch, passwordsDiffer),
		},
		onSubmit: ({ value }) => reset.mutate(value.newPassword),
	});

	if (
		reset.error instanceof AuthError &&
		reset.error.code === "INVALID_TOKEN"
	) {
		return <ExpiredLink />;
	}

	return (
		<>
			<AuthHeading title="Choose a new password">
				Use at least {minLength} characters.
			</AuthHeading>
			<Form onSubmit={form.handleSubmit}>
				<ErrorAlert error={reset.error} />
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
				<Button type="submit" disabled={reset.isPending}>
					Update password
				</Button>
			</Form>
		</>
	);
}

function ExpiredLink() {
	return (
		<>
			<AuthHeading icon={ClockIcon} title="This link has expired">
				Reset links work once and for a limited time.
			</AuthHeading>
			<AuthFooter to="/forgot-password" label="Send a new link" />
			<AuthFooter to="/login" label="Back to sign in" />
		</>
	);
}
