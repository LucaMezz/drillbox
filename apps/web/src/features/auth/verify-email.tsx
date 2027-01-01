import { Alert } from "@drillbox/ui/components/alert";
import { Button } from "@drillbox/ui/components/button";
import { CheckIcon, ClockIcon, MailIcon } from "lucide-react";

import { ErrorAlert } from "@/components/error-alert";

import { useResendVerification } from "./mutations";
import { AuthFooter, AuthHeading } from "./parts";

/**
 * Before the link is opened, `email` says where it went. The link itself leads
 * back here with `verified`, and with `error` when it did not work.
 */
export function VerifyEmail({
	email,
	verified,
	error,
}: {
	email?: string;
	verified?: boolean;
	error?: string;
}) {
	const resend = useResendVerification();

	if (error) {
		return (
			<>
				<AuthHeading icon={ClockIcon} title="This link has expired">
					Sign in to get a new verification link.
				</AuthHeading>
				<AuthFooter to="/login" label="Back to sign in" />
			</>
		);
	}

	if (verified || !email) {
		return (
			<>
				<AuthHeading icon={CheckIcon} title="Email verified">
					Your email address is confirmed.
				</AuthHeading>
				<AuthFooter to="/dashboard" label="Continue to drillbox" />
			</>
		);
	}

	return (
		<>
			<AuthHeading icon={MailIcon} title="Check your email">
				We sent a verification link to {email}. Open it to finish setting up
				your account.
			</AuthHeading>
			<ErrorAlert error={resend.error} />
			{resend.isSuccess && <Alert>Email sent again.</Alert>}
			<Button
				variant="outline"
				disabled={resend.isPending}
				onClick={() => resend.mutate(email)}
			>
				Resend email
			</Button>
			<AuthFooter to="/login" label="Back to sign in" />
		</>
	);
}
