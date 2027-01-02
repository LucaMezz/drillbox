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

type Limits = {
	maxSteps?: number;
	timeLimitInMs?: number;
	onError?: (error: unknown) => void;
};

// nginx gives up on a request after 300 seconds, and the work done would be lost.
const defaultTimeLimitInMs = 240_000;

type Permissions = Preferences["assistant"]["tools"];

export class Agent implements Assistant {
	private readonly maxSteps: number;
	private readonly timeLimitInMs: number;
	private readonly onError: (error: unknown) => void;

	constructor(
		private readonly llm: LlmProvider,
		private readonly registry: ToolRegistry,
		private readonly preferences: PreferencesService,
		{
			maxSteps = 8,
			timeLimitInMs = defaultTimeLimitInMs,
			onError = console.error,
		}: Limits = {},
	) {
		this.maxSteps = maxSteps;
		this.timeLimitInMs = timeLimitInMs;
		this.onError = onError;
	}

	/** Returns the whole conversation: send it back, with `approved`, to answer pending calls. */
	async chat({ userId, messages, approved }: Parameters<Assistant["chat"]>[0]) {
		const deadline = AbortSignal.timeout(this.timeLimitInMs);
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
			const reply = await this.llm
				.complete({
					system,
					messages: [...transcript],
					tools: this.registry.list({ permissions }),
					signal: deadline,
				})
				.catch((error) => {
					if (deadline.aborted) return null;
					throw error;
				});
			if (!reply) return stopped(transcript, "I ran out of time.");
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

		return stopped(transcript, `I stopped after ${this.maxSteps} steps.`);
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

/** Ends a turn early, keeping the results of the tools that already ran. */
function stopped(transcript: ChatMessage[], reason: string) {
	const content = `${reason} Ask me to continue if you want more.`;
	return {
		messages: [...transcript, { role: "assistant" as const, content }],
		pending: [],
	};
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
