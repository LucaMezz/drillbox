import { useNavigate } from "@tanstack/react-router";

import { ChatView } from "./chat-view";
import { useAssistant } from "./state";

export function AssistantPage() {
	const { setOpen } = useAssistant();
	const navigate = useNavigate();
	const leave = (panelOpen: boolean) => {
		setOpen(panelOpen);
		void navigate({ to: "/dashboard" });
	};
	return (
		<main className="h-[calc(100svh-3.5rem)]">
			<ChatView
				wide
				onShrink={() => leave(true)}
				onClose={() => leave(false)}
			/>
		</main>
	);
}
