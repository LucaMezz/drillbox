import { Alert } from "@drillbox/ui/components/alert";
import { Button } from "@drillbox/ui/components/button";
import { useForm } from "@tanstack/react-form";
import { Link } from "@tanstack/react-router";
import { z } from "zod";

import { ErrorAlert } from "@/components/error-alert";
import { Form } from "@/components/form";
import { TextField } from "@/components/text-field";
import type { InstanceConfig } from "@/lib/instance";
import { emailSchema, requiredPasswordSchema } from "@/lib/validation";

import { useSignIn } from "./mutations";
import { AuthFooter, AuthHeading, textLinkClass } from "./parts";
import { OrDivider, SsoButtons } from "./sso-buttons";
import { ssoErrorMessage } from "./sso-error";

export function SignIn({
	config,
	ssoError,
}: {
	config: InstanceConfig;
	ssoError?: string;
}) {
	return (
		<>
			<AuthHeading title="Welcome back">
				Sign in to pick up where you left off.
			</AuthHeading>
			{ssoError && (
				<Alert variant="destructive">{ssoErrorMessage(ssoError, config)}</Alert>
			)}
			{config.passwordLogin && <PasswordSignIn canReset={config.email} />}
			{config.passwordLogin && config.ssoProviders.length > 0 && <OrDivider />}
			<SsoButtons providers={config.ssoProviders} />
			{config.passwordSignUp && (
				<AuthFooter text="New here?" to="/signup" label="Create an account" />
			)}
		</>
	);
}

function PasswordSignIn({ canReset }: { canReset: boolean }) {
	const signIn = useSignIn();
	const form = useForm({
		defaultValues: { email: "", password: "" },
		validators: {
			onSubmit: z.object({
				email: emailSchema,
				password: requiredPasswordSchema,
			}),
		},
		onSubmit: ({ value }) => signIn.mutate(value),
	});

	return (
		<Form onSubmit={form.handleSubmit}>
			<ErrorAlert error={signIn.error} />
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
						autoComplete="current-password"
					/>
				)}
			</form.Field>
			{canReset && (
				<Link to="/forgot-password" className={`${textLinkClass} self-start`}>
					Forgot password?
				</Link>
			)}
			<Button type="submit" disabled={signIn.isPending}>
				Sign in
			</Button>
		</Form>
	);
}
