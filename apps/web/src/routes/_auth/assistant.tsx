import { createFileRoute, redirect } from "@tanstack/react-router";

import Header from "@/components/header";
import { AssistantPage } from "@/features/assistant/page";

export const Route = createFileRoute("/_auth/assistant")({
	component: RouteComponent,
	beforeLoad: ({ context }) => {
		if (!context.config.assistant) {
			throw redirect({ to: "/dashboard" });
		}
	},
});

function RouteComponent() {
	return (
		<>
			<Header ask={false} />
			<AssistantPage />
		</>
	);
}
