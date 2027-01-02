import { Button } from "@drillbox/ui/components/button";
import { useForm } from "@tanstack/react-form";
import { MailIcon } from "lucide-react";
import { z } from "zod";

import { ErrorAlert } from "@/components/error-alert";
import { Form } from "@/components/form";
import { TextField } from "@/components/text-field";
import { emailSchema } from "@/lib/validation";

import { useRequestPasswordReset } from "./mutations";
import { AuthFooter, AuthHeading } from "./parts";

export function ForgotPassword() {
	const request = useRequestPasswordReset();
	const form = useForm({
		defaultValues: { email: "" },
		validators: { onSubmit: z.object({ email: emailSchema }) },
		onSubmit: ({ value }) => request.mutate(value.email),
	});

	if (request.isSuccess) {
		return (
			<>
				<AuthHeading icon={MailIcon} title="Check your email">
					If {request.variables} has an account, a reset link is on its way.
				</AuthHeading>
				<AuthFooter to="/login" label="Back to sign in" />
			</>
		);
	}

	return (
		<>
			<AuthHeading title="Reset your password">
				Enter your email and we will send you a reset link.
			</AuthHeading>
			<Form onSubmit={form.handleSubmit}>
				<ErrorAlert error={request.error} />
				<form.Field name="email">
					{(field) => (
						<TextField
							field={field}
							label="Email"
							type="email"
							autoComplete="username"
							placeholder="you@example.com"
						/>
					)}
				</form.Field>
				<Button type="submit" disabled={request.isPending}>
					Send reset link
				</Button>
			</Form>
			<AuthFooter to="/login" label="Back to sign in" />
		</>
	);
}
