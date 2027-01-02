import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";

import type { InstanceConfig } from "@/lib/instance";

export function renderApp(view: ReactNode) {
	const queryClient = new QueryClient({
		defaultOptions: { queries: { retry: false } },
	});
	render(
		<QueryClientProvider client={queryClient}>{view}</QueryClientProvider>,
	);
	return { user: userEvent.setup(), queryClient };
}

export function instanceConfig(
	overrides: Partial<InstanceConfig> = {},
): InstanceConfig {
	return {
		passwordLogin: true,
		passwordSignUp: true,
		ssoProviders: [],
		email: true,
		requireEmailVerification: false,
		accountDeletion: true,
		mcp: true,
		appSignIn: true,
		assistant: true,
		minPasswordLength: 8,
		...overrides,
	};
}
