import type { ChatMessage, ToolCall } from "@drillbox/core/assistant";
import type { Tool } from "@drillbox/core/tools";

export interface LlmProvider {
	complete(input: {
		system: string;
		messages: ChatMessage[];
		tools: Tool[];
	}): Promise<{ content: string; toolCalls: ToolCall[] }>;
}
