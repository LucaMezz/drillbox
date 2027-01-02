import type {
	Assistant,
	ChatMessage,
	ToolCall,
} from "@drillbox/core/assistant";
import {
	NotFoundError,
	ToolInputError,
	ToolNotAvailableError,
} from "@drillbox/core/errors";
import type {
	Preferences,
	PreferencesService,
} from "@drillbox/core/preferences";
import { permissionFor, type ToolRegistry } from "@drillbox/core/tools";

import type { LlmProvider } from "./provider";

const hintStyles: Record<Preferences["assistant"]["hints"], string> = {
	nudge:
		"When the user is stuck, give one short nudge and let them do the rest. Do not give the solution.",
	guided:
		"When the user is stuck, guide them step by step, one step at a time, and let them try each one.",
	full: "When the user is stuck, you may explain the complete solution.",
};

const declined = JSON.stringify({
	error: "The user did not approve this call",
});

type Permissions = Preferences["assistant"]["tools"];

export class Agent implements Assistant {
	constructor(
		private readonly llm: LlmProvider,
		private readonly registry: ToolRegistry,
		private readonly preferences: PreferencesService,
		private readonly maxSteps = 8,
		private readonly onError: (error: unknown) => void = console.error,
	) {}

	/** Returns the whole conversation: send it back, with `approved`, to answer pending calls. */
	async chat({ userId, messages, approved }: Parameters<Assistant["chat"]>[0]) {
		const { assistant } = await this.preferences.get(userId);
		const permissions = assistant.tools;
		const system = `You are the assistant in drillbox, a coding practice app. ${hintStyles[assistant.hints]}`;

		const { transcript, open } = closeAbandonedCalls(messages);
		// Approvals count for these calls only, never for ones the model makes below.
		const waiting = await this.runCalls(
			open,
			userId,
			permissions,
			new Set(approved),
		);
		transcript.push(...waiting.results);
		if (waiting.pending.length > 0) {
			return { messages: transcript, pending: waiting.pending };
		}

		for (let step = 0; step < this.maxSteps; step++) {
			const reply = await this.llm.complete({
				system,
				messages: [...transcript],
				tools: this.registry.list({ permissions }),
			});
			const toolCalls = withUniqueIds(reply.toolCalls, transcript);
			transcript.push({
				role: "assistant",
				content: reply.content,
				...(toolCalls.length > 0 && { toolCalls }),
			});
			if (toolCalls.length === 0) {
				return { messages: transcript, pending: [] };
			}
			const { results, pending } = await this.runCalls(
				toolCalls,
				userId,
				permissions,
			);
			transcript.push(...results);
			if (pending.length > 0) return { messages: transcript, pending };
		}

		transcript.push({
			role: "assistant",
			content: `I stopped after ${this.maxSteps} steps. Ask me to continue if you want more.`,
		});
		return { messages: transcript, pending: [] };
	}

	/** Runs what may run now, one at a time, and returns the rest as pending. */
	private async runCalls(
		calls: ToolCall[],
		userId: string,
		permissions: Permissions,
		approved = new Set<string>(),
	) {
		const results: ChatMessage[] = [];
		const pending: ToolCall[] = [];
		for (const call of calls) {
			if (!approved.has(call.id) && this.needsApproval(call, permissions)) {
				pending.push(call);
				continue;
			}
			results.push({
				role: "tool",
				toolCallId: call.id,
				content: await this.run(call, userId, permissions),
			});
		}
		return { results, pending };
	}

	/** A call that cannot run anyway is not worth asking about. */
	private needsApproval(call: ToolCall, permissions: Permissions): boolean {
		const tool = this.registry
			.list({ permissions })
			.find(({ name }) => name === call.name);
		return (
			tool !== undefined &&
			permissionFor(tool, permissions) === "confirm" &&
			tool.inputSchema.safeParse(call.input).success
		);
	}

	private async run(
		{ name, input }: ToolCall,
		userId: string,
		permissions: Permissions,
	): Promise<string> {
		try {
			const result = await this.registry.run(
				name,
				input,
				{ userId },
				{ permissions },
			);
			return JSON.stringify(result ?? null);
		} catch (error) {
			if (
				error instanceof ToolNotAvailableError ||
				error instanceof ToolInputError ||
				error instanceof NotFoundError
			) {
				return JSON.stringify({ error: error.message });
			}
			this.onError(error);
			return JSON.stringify({ error: "The tool failed" });
		}
	}
}

/**
 * Models require a result for every call. Calls that the conversation has moved past get a refusal;
 * `open` holds the unanswered calls of the step it ends with.
 */
function closeAbandonedCalls(messages: ChatMessage[]) {
	const transcript: ChatMessage[] = [];
	let open: ToolCall[] = [];
	const close = () => {
		for (const { id } of open) {
			transcript.push({ role: "tool", toolCallId: id, content: declined });
		}
		open = [];
	};
	for (const message of messages) {
		if (message.role === "tool") {
			open = open.filter(({ id }) => id !== message.toolCallId);
		} else {
			close();
			if (message.role === "assistant") open = message.toolCalls ?? [];
		}
		transcript.push(message);
	}
	return { transcript, open };
}

/** Some models repeat ids or send none, and an approval must name exactly one call. */
function withUniqueIds(
	calls: ToolCall[],
	transcript: ChatMessage[],
): ToolCall[] {
	const used = new Set(
		transcript.flatMap((message) =>
			message.role === "assistant"
				? (message.toolCalls ?? []).map(({ id }) => id)
				: [],
		),
	);
	return calls.map((call) => {
		const id = call.id && !used.has(call.id) ? call.id : crypto.randomUUID();
		used.add(id);
		return { ...call, id };
	});
}
