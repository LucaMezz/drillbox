import { Button } from "@drillbox/ui/components/button";

import { ErrorAlert } from "@/components/error-alert";
import type { InstanceConfig } from "@/lib/instance";

import { useSsoSignIn } from "./mutations";

export function SsoButtons({
	providers,
}: {
	providers: InstanceConfig["ssoProviders"];
}) {
	const signIn = useSsoSignIn();
	if (providers.length === 0) return null;

	return (
		<div className="flex flex-col gap-3">
			<ErrorAlert error={signIn.error} />
			{providers.map(({ id, name }) => (
				<Button
					key={id}
					variant="outline"
					disabled={signIn.isPending}
					onClick={() => signIn.mutate(id)}
				>
					Continue with {name}
				</Button>
			))}
		</div>
	);
}

export function OrDivider() {
	return (
		<div className="text-muted-foreground flex items-center gap-3 text-xs">
			<span className="bg-border h-px flex-1" />
			or
			<span className="bg-border h-px flex-1" />
		</div>
	);
}
