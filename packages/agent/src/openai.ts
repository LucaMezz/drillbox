import type { ChatMessage, ToolCall } from "@drillbox/core/assistant";
import type { Tool } from "@drillbox/core/tools";
import { z } from "zod";

import type { LlmProvider } from "./provider";

const timeoutInMs = 120_000;

const completionSchema = z.object({
	choices: z.tuple(
		[
			z.object({
				message: z.object({
					content: z.string().nullish(),
					tool_calls: z
						.array(
							z.object({
								id: z.string().nullish(),
								function: z.object({
									name: z.string(),
									arguments: z.string().nullish(),
								}),
							}),
						)
						.nullish(),
				}),
			}),
		],
		z.unknown(),
	),
});

/** Any server that speaks the OpenAI chat completions API, Ollama among them. */
export class OpenAiCompatibleProvider implements LlmProvider {
	constructor(
		private readonly options: {
			baseUrl: string;
			apiKey?: string;
			model: string;
		},
		private readonly fetch: typeof globalThis.fetch = globalThis.fetch,
	) {}

	async complete({
		system,
		messages,
		tools,
		signal,
	}: Parameters<LlmProvider["complete"]>[0]) {
		const { baseUrl, apiKey, model } = this.options;
		const response = await this.fetch(
			`${baseUrl.replace(/\/+$/, "")}/chat/completions`,
			{
				method: "POST",
				headers: {
					"content-type": "application/json",
					...(apiKey && { authorization: `Bearer ${apiKey}` }),
				},
				body: JSON.stringify({
					model,
					messages: [
						{ role: "system", content: system },
						...messages.map(toWireMessage),
					],
					// Some servers reject an empty list.
					...(tools.length > 0 && { tools: tools.map(toWireTool) }),
				}),
				signal: AbortSignal.any([signal, AbortSignal.timeout(timeoutInMs)]),
			},
		);
		if (!response.ok) {
			const detail = (await response.text()).slice(0, 500);
			throw new Error(
				`The assistant's model answered ${response.status}: ${detail}`,
			);
		}

		const [{ message }] = completionSchema.parse(await response.json()).choices;
		return {
			content: message.content ?? "",
			toolCalls: (message.tool_calls ?? []).map(
				(call): ToolCall => ({
					id: call.id ?? "",
					name: call.function.name,
					input: parseArguments(call.function.arguments),
				}),
			),
		};
	}
}

/** Text that is not JSON is passed on as it is, for the tool's input schema to reject. */
function parseArguments(text: string | null | undefined): unknown {
	if (!text) return {};
	try {
		return JSON.parse(text);
	} catch {
		return text;
	}
}

function toWireMessage(message: ChatMessage) {
	if (message.role === "tool") {
		return {
			role: message.role,
			tool_call_id: message.toolCallId,
			content: message.content,
		};
	}
	if (message.role === "assistant" && message.toolCalls?.length) {
		return {
			role: message.role,
			content: message.content,
			tool_calls: message.toolCalls.map(({ id, name, input }) => ({
				id,
				type: "function",
				function: { name, arguments: toArguments(input) },
			})),
		};
	}
	return { role: message.role, content: message.content };
}

// Servers require an object here; the tool's result already tells the model what was wrong.
function toArguments(input: unknown): string {
	const isObject = typeof input === "object" && input !== null;
	return JSON.stringify(isObject ? input : {});
}

function toWireTool(tool: Tool) {
	return {
		type: "function",
		function: {
			name: tool.name,
			description: tool.description,
			parameters: z.toJSONSchema(tool.inputSchema, { io: "input" }),
		},
	};
}
