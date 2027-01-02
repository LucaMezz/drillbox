import type { AppRouterClient } from "@drillbox/api/routers/index";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { createContext, type ReactNode, useContext, useState } from "react";

import { usePreferences } from "@/features/settings/use-preferences";
import { orpc } from "@/utils/orpc";

type Request = Parameters<AppRouterClient["assistant"]["chat"]>[0];
export type ChatMessage = Request["messages"][number];
export type ToolCall = NonNullable<
	Extract<ChatMessage, { role: "assistant" }>["toolCalls"]
>[number];

/** One conversation, shared by the side panel and the full page. */
function useConversation(configured: boolean) {
	const enabled = usePreferences().data?.assistant.enabled;
	const queryClient = useQueryClient();
	const chat = useMutation(orpc.assistant.chat.mutationOptions());
	const [messages, setMessages] = useState<ChatMessage[]>([]);
	const [pending, setPending] = useState<ToolCall[]>([]);
	const [open, setOpen] = useState(false);

	const run = (request: Request) => {
		setMessages(request.messages);
		// Not called for a chat that was since started over.
		chat.mutate(request, {
			onSuccess: (reply) => {
				setMessages(reply.messages);
				setPending(reply.pending);
				// A tool may have changed what the page shows.
				void queryClient.invalidateQueries();
			},
		});
	};
	const answer = (approved: string[], declined: string[]) =>
		run({ messages, approved, declined });

	return {
		available: configured && enabled === true,
		open,
		setOpen,
		messages,
		pending,
		sending: chat.isPending,
		failed: chat.isError,
		send: (content: string) => {
			setPending([]);
			run({
				messages: [...messages, { role: "user", content }],
				approved: [],
				declined: [],
			});
		},
		confirm: (id: string) => answer([id], []),
		cancel: (id: string) => answer([], [id]),
		retry: () => {
			if (chat.variables) run(chat.variables);
		},
		reset: () => {
			chat.reset();
			setMessages([]);
			setPending([]);
		},
	};
}

const Conversation = createContext<ReturnType<typeof useConversation> | null>(
	null,
);

export function AssistantProvider({
	configured,
	children,
}: {
	/** Whether this instance has a model. */
	configured: boolean;
	children: ReactNode;
}) {
	return (
		<Conversation value={useConversation(configured)}>{children}</Conversation>
	);
}

/** Null outside the signed-in pages. */
export const useOptionalAssistant = () => useContext(Conversation);

export function useAssistant() {
	const assistant = useOptionalAssistant();
	if (!assistant) throw new Error("There is no AssistantProvider");
	return assistant;
}
