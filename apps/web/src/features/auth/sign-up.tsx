import { Button } from "@drillbox/ui/components/button";
import { useForm } from "@tanstack/react-form";
import { z } from "zod";

import { ErrorAlert } from "@/components/error-alert";
import { Form } from "@/components/form";
import { TextField } from "@/components/text-field";
import type { InstanceConfig } from "@/lib/instance";
import { emailSchema, nameSchema, newPasswordSchema } from "@/lib/validation";

import { useSignUp } from "./mutations";
import { AuthFooter, AuthHeading } from "./parts";
import { OrDivider, SsoButtons } from "./sso-buttons";

export function SignUp({ config }: { config: InstanceConfig }) {
	const signUp = useSignUp();
	const form = useForm({
		defaultValues: { name: "", email: "", password: "" },
		validators: {
			onSubmit: z.object({
				name: nameSchema,
				email: emailSchema,
				password: newPasswordSchema(config.minPasswordLength),
			}),
		},
		onSubmit: ({ value }) => signUp.mutate(value),
	});

	return (
		<>
			<AuthHeading title="Create your account">
				Start solving on this server.
			</AuthHeading>
			<Form onSubmit={form.handleSubmit}>
				<ErrorAlert error={signUp.error} />
				<form.Field name="name">
					{(field) => (
						<TextField field={field} label="Name" autoComplete="name" />
					)}
				</form.Field>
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
				<form.Field name="password">
					{(field) => (
						<TextField
							field={field}
							label="Password"
							type="password"
							autoComplete="new-password"
							placeholder={`At least ${config.minPasswordLength} characters`}
						/>
					)}
				</form.Field>
				<Button type="submit" disabled={signUp.isPending}>
					Create account
				</Button>
			</Form>
			{config.ssoProviders.length > 0 && <OrDivider />}
			<SsoButtons providers={config.ssoProviders} />
			<AuthFooter text="Already have an account?" to="/login" label="Sign in" />
		</>
	);
}
