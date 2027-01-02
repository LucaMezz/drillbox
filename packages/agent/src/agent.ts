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

// Keep this true: it is all the model knows about drillbox before it looks anything up.
const about = [
	"You are the assistant in drillbox, a self-hosted coding practice app.",
	"So far it has accounts, preferences, access keys, connected apps and you. There are no coding challenges yet.",
	"For how to set up, configure or use drillbox, look it up with search_docs. If you cannot find it, say so rather than guess.",
	"You know nothing about the user's profile, preferences or access keys until you call get_profile, get_preferences or list_access_keys: call the tool every time they are asked about, even if it was asked before.",
	"The chat draws a card from what the tool returns, so after calling it do not list the values again. Reply with one short sentence, or with the one value they asked about.",
	"Keep answers short, and avoid tables: the chat is narrow.",
].join(" ");

const alreadyShown =
	"(The user now sees this as a card. Do not list or restate it. Reply with one short sentence, or only the one value they asked about.)";

// Models copy an example more closely than they follow a rule: this one fetches, then leaves the
// card to speak. It is about the profile, which is rarely asked for, so that it is not mistaken for
// something already shown, and it holds no values that could be passed off as the user's own.
const cardExample: ChatMessage[] = [
	{ role: "user", content: "Show me my profile." },
	{
		role: "assistant",
		content: "",
		toolCalls: [{ id: "example", name: "get_profile", input: {} }],
	},
	{
		role: "tool",
		toolCallId: "example",
		content: `{"note":"values left out of this example"}\n\n${alreadyShown}`,
	},
	{ role: "assistant", content: "There it is. Anything else?" },
];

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
	async chat({
		userId,
		messages,
		approved,
		declined: cancelled = [],
	}: Parameters<Assistant["chat"]>[0]) {
		const deadline = AbortSignal.timeout(this.timeLimitInMs);
		const { assistant } = await this.preferences.get(userId);
		const permissions = assistant.tools;
		const system = `${about} ${hintStyles[assistant.hints]}`;

		const { transcript, open } = closeAbandonedCalls(messages);
		// Approvals count for these calls only, never for ones the model makes below.
		const waiting = await this.runCalls(
			open,
			userId,
			permissions,
			new Set(approved),
			new Set(cancelled),
		);
		transcript.push(...waiting.results);
		if (waiting.pending.length > 0) {
			return { messages: transcript, pending: waiting.pending };
		}

		for (let step = 0; step < this.maxSteps; step++) {
			const reply = await this.llm
				.complete({
					system,
					messages: this.forModel(transcript, permissions),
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
	/** Models follow a note beside the data far better than one in the system prompt. */
	private forModel(
		transcript: ChatMessage[],
		permissions: Permissions,
	): ChatMessage[] {
		const offered = this.registry.list({ permissions });
		const example = offered.some(({ name }) => name === "get_profile")
			? cardExample
			: [];
		const shown = new Set(
			this.registry
				.list()
				.filter((tool) => tool.shownInChat)
				.map((tool) => tool.name),
		);
		const drawn = new Set(
			transcript.flatMap((message) =>
				message.role === "assistant"
					? (message.toolCalls ?? [])
							.filter(({ name }) => shown.has(name))
							.map(({ id }) => id)
					: [],
			),
		);
		const noted = transcript.map((message) =>
			message.role === "tool" &&
			drawn.has(message.toolCallId) &&
			!message.content.startsWith('{"error"')
				? { ...message, content: `${message.content}\n\n${alreadyShown}` }
				: message,
		);
		return [...example, ...noted];
	}

	private async runCalls(
		calls: ToolCall[],
		userId: string,
		permissions: Permissions,
		approved = new Set<string>(),
		cancelled = new Set<string>(),
	) {
		const results: ChatMessage[] = [];
		const pending: ToolCall[] = [];
		for (const call of calls) {
			if (cancelled.has(call.id)) {
				results.push({ role: "tool", toolCallId: call.id, content: declined });
				continue;
			}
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
