import type { ChatMessage, ToolCall } from "@drillbox/core/assistant";
import type { Tool } from "@drillbox/core/tools";

export interface LlmProvider {
	complete(input: {
		system: string;
		messages: ChatMessage[];
		tools: Tool[];
		/** Aborts when nobody waits for the answer any more. */
		signal: AbortSignal;
	}): Promise<{ content: string; toolCalls: ToolCall[] }>;
}
