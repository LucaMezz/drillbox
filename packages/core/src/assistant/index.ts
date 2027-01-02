import { z } from "zod";

export const toolCallSchema = z.object({
	id: z.string(),
	name: z.string(),
	input: z.unknown(),
});
export type ToolCall = z.infer<typeof toolCallSchema>;

export const chatMessageSchema = z.discriminatedUnion("role", [
	z.object({ role: z.literal("user"), content: z.string() }),
	z.object({
		role: z.literal("assistant"),
		content: z.string(),
		toolCalls: z.array(toolCallSchema).optional(),
	}),
	z.object({
		role: z.literal("tool"),
		toolCallId: z.string(),
		content: z.string(),
	}),
]);
export type ChatMessage = z.infer<typeof chatMessageSchema>;

export interface Assistant {
	/** `approved` and `declined` hold the ids of pending tool calls the user answered. */
	chat(input: {
		userId: string;
		messages: ChatMessage[];
		approved: string[];
		declined?: string[];
	}): Promise<{ messages: ChatMessage[]; pending: ToolCall[] }>;
}
