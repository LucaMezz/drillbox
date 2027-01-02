import type { ChatMessage, ToolCall } from "@drillbox/core/assistant";
import {
	type Preferences,
	type PreferencesPatch,
	PreferencesService,
} from "@drillbox/core/preferences";
import { type Tool, ToolRegistry } from "@drillbox/core/tools";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";

import { Agent, type LlmProvider } from "./index";

type Reply = Awaited<ReturnType<LlmProvider["complete"]>>;

const read = vi.fn(async (_input: unknown, ctx: { userId: string }) => ({
	owner: ctx.userId,
}));
const write = vi.fn(async (_input: unknown) => ({ saved: true }));
const tools: Tool[] = [
	{
		name: "look",
		description: "Look.",
		resource: "profile",
		access: "read",
		inputSchema: z.object({}),
		run: read,
	},
	{
		name: "show",
		description: "Show.",
		resource: "profile",
		access: "read",
		shownInChat: true,
		inputSchema: z.object({}),
		run: read,
	},
	{
		name: "save",
		description: "Save.",
		resource: "preferences",
		access: "write",
		inputSchema: z.object({ value: z.string() }),
		run: write,
	},
];

let preferences: PreferencesService;
const onError = vi.fn();

beforeEach(() => {
	vi.clearAllMocks();
	const saved = new Map<string, Preferences>();
	preferences = new PreferencesService({
		find: async (userId) => saved.get(userId) ?? null,
		save: async (userId, value) => {
			saved.set(userId, value);
		},
	});
});

const say = (content: string): Reply => ({ content, toolCalls: [] });
const ask = (...toolCalls: ToolCall[]): Reply => ({ content: "", toolCalls });
const look: ToolCall = { id: "c1", name: "look", input: {} };
const save: ToolCall = { id: "c2", name: "save", input: { value: "x" } };
const hello: ChatMessage = { role: "user", content: "Hi" };

function setUp(
	replies: Reply[],
	limits: { maxSteps?: number; timeLimitInMs?: number } = {},
	more: Tool[] = [],
) {
	const complete = vi.fn<LlmProvider["complete"]>(
		async () => replies.shift() ?? say("done"),
	);
	const agent = new Agent(
		{ complete },
		new ToolRegistry([...tools, ...more]),
		preferences,
		{
			...limits,
			onError,
		},
	);
	const chat = (
		messages: ChatMessage[] = [hello],
		approved: string[] = [],
		declined: string[] = [],
	) => agent.chat({ userId: "ada", messages, approved, declined });
	return { chat, complete };
}

const results = (messages: ChatMessage[]) =>
	messages.flatMap((message) =>
		message.role === "tool"
			? [[message.toolCallId, JSON.parse(message.content)]]
			: [],
	);

describe("a result the chat draws as a card", () => {
	const show: ToolCall = { id: "c3", name: "show", input: {} };
	const given = (complete: ReturnType<typeof setUp>["complete"]) =>
		complete.mock.calls[1]?.[0].messages.at(-1)?.content;

	it("reaches the model with a note not to repeat it", async () => {
		const { chat, complete } = setUp([ask(show), say("Ok")]);

		const { messages } = await chat();

		expect(given(complete)).toMatch(/owner.*Do not list/s);
		expect(results(messages)).toEqual([["c3", { owner: "ada" }]]);
	});

	it("has no note when it is not drawn", async () => {
		const { chat, complete } = setUp([ask(look), say("Ok")]);

		await chat();

		expect(given(complete)).toBe('{"owner":"ada"}');
	});
});

describe("the example of answering with a card", () => {
	const getProfile: Tool = {
		name: "get_profile",
		description: "Profile.",
		resource: "profile",
		access: "read",
		shownInChat: true,
		inputSchema: z.object({}),
		run: read,
	};

	it("goes to the model ahead of the chat, and not into the transcript", async () => {
		const { chat, complete } = setUp([say("Hello")], {}, [getProfile]);

		const { messages } = await chat();

		const sent = complete.mock.calls[0]?.[0].messages ?? [];
		expect(sent.map(({ role }) => role)).toEqual([
			"user",
			"assistant",
			"tool",
			"assistant",
			"user",
		]);
		expect(sent.at(-1)).toEqual(hello);
		expect(messages).toEqual([hello, { role: "assistant", content: "Hello" }]);
	});

	it("is left out when the user has turned the tool off", async () => {
		await preferences.update("ada", {
			assistant: { tools: { get_profile: "off" } },
		});
		const { chat, complete } = setUp([say("Hello")], {}, [getProfile]);

		await chat();

		expect(complete.mock.calls[0]?.[0].messages).toEqual([hello]);
	});
});

describe("the loop", () => {
	it("returns the conversation with the reply", async () => {
		const { chat } = setUp([say("Hello")]);

		expect(await chat()).toEqual({
			messages: [hello, { role: "assistant", content: "Hello" }],
			pending: [],
		});
	});

	it("runs an allowed tool and gives the model its result", async () => {
		const { chat, complete } = setUp([ask(look), say("You are ada")]);

		const { messages, pending } = await chat();

		expect(pending).toEqual([]);
		expect(results(messages)).toEqual([["c1", { owner: "ada" }]]);
		expect(complete).toHaveBeenCalledTimes(2);
		expect(complete.mock.calls[1]?.[0].messages.at(-1)?.role).toBe("tool");
		expect(messages.at(-1)).toEqual({
			role: "assistant",
			content: "You are ada",
		});
	});

	it("stops after the step limit", async () => {
		const { chat, complete } = setUp(
			Array.from({ length: 20 }, () => ask(look)),
			{ maxSteps: 3 },
		);

		const { messages } = await chat();

		expect(complete).toHaveBeenCalledTimes(3);
		expect(messages.at(-1)).toMatchObject({
			role: "assistant",
			content: expect.stringContaining("3 steps"),
		});
	});

	it("takes 8 steps by default", async () => {
		const { chat, complete } = setUp(
			Array.from({ length: 20 }, () => ask(look)),
		);

		await chat();

		expect(complete).toHaveBeenCalledTimes(8);
	});

	it("keeps what it did when the time runs out", async () => {
		const { chat, complete } = setUp([ask(look)], { timeLimitInMs: 20 });
		const answer = complete.getMockImplementation();
		complete.mockImplementation(async (request) => {
			if (complete.mock.calls.length === 1 && answer) return answer(request);
			return new Promise((_resolve, reject) => {
				request.signal.addEventListener("abort", () =>
					reject(request.signal.reason),
				);
			});
		});

		const { messages, pending } = await chat();

		expect(pending).toEqual([]);
		expect(results(messages)).toEqual([["c1", { owner: "ada" }]]);
		expect(messages.at(-1)).toMatchObject({
			role: "assistant",
			content: expect.stringContaining("ran out of time"),
		});
	});

	it("passes on a failure of the model within the time", async () => {
		const { chat, complete } = setUp([]);
		complete.mockRejectedValue(new Error("model down"));

		await expect(chat()).rejects.toThrow("model down");
	});

	it("gives every call its own id", async () => {
		const { chat } = setUp([ask(look, { ...look }), ask(look)]);

		const { messages } = await chat();

		const ids = results(messages).map(([id]) => id);
		expect(new Set(ids).size).toBe(3);
	});
});

describe("confirmation", () => {
	it("returns a call as pending without running it", async () => {
		const { chat, complete } = setUp([ask(save)]);

		const { messages, pending } = await chat();

		expect(pending).toEqual([save]);
		expect(write).not.toHaveBeenCalled();
		expect(complete).toHaveBeenCalledTimes(1);
		expect(messages.at(-1)).toMatchObject({ toolCalls: [save] });
	});

	it("runs the allowed calls of a mixed step", async () => {
		const { chat } = setUp([ask(look, save)]);

		const { messages, pending } = await chat();

		expect(read).toHaveBeenCalledOnce();
		expect(pending).toEqual([save]);
		expect(results(messages).map(([id]) => id)).toEqual(["c1"]);
	});

	it("runs an approved call and carries on", async () => {
		const { chat } = setUp([ask(look, save), say("Saved")]);
		const first = await chat();

		const second = await chat(first.messages, ["c2"]);

		expect(write).toHaveBeenCalledExactlyOnceWith(
			{ value: "x" },
			{ userId: "ada" },
		);
		expect(read).toHaveBeenCalledOnce();
		expect(second.pending).toEqual([]);
		expect(second.messages.at(-1)).toMatchObject({ content: "Saved" });
	});

	it("stays pending until approved, without asking the model", async () => {
		const { chat, complete } = setUp([ask(save)]);
		const first = await chat();

		const second = await chat(first.messages);

		expect(second).toEqual(first);
		expect(complete).toHaveBeenCalledTimes(1);
	});

	it("declines a call that the user talked past, even if approved", async () => {
		const { chat } = setUp([ask(save), say("Fine")]);
		const first = await chat();
		const next: ChatMessage = { role: "user", content: "No, wait" };

		const { messages, pending } = await chat([...first.messages, next], ["c2"]);

		expect(write).not.toHaveBeenCalled();
		expect(pending).toEqual([]);
		expect(messages.map((message) => message.role)).toEqual([
			"user",
			"assistant",
			"tool",
			"user",
			"assistant",
		]);
	});

	it("does not carry an approval over to a call the model makes later", async () => {
		const { chat } = setUp([ask(save), ask({ ...save })]);
		const first = await chat();

		const second = await chat(first.messages, ["c2"]);

		expect(write).toHaveBeenCalledOnce();
		expect(second.pending).toHaveLength(1);
		expect(second.pending[0]?.id).not.toBe("c2");
	});

	it("follows the user's permissions", async () => {
		await preferences.update("ada", {
			assistant: { tools: { look: "confirm", save: "allow" } },
		});
		const { chat } = setUp([ask(look, save)]);

		const { pending } = await chat();

		expect(pending).toEqual([look]);
		expect(write).toHaveBeenCalledOnce();
	});
});

describe("refusals", () => {
	const off: PreferencesPatch = { assistant: { tools: { save: "off" } } };

	it("neither offers nor runs a tool that is off, approved or not", async () => {
		await preferences.update("ada", off);
		const { chat, complete } = setUp([ask(save)]);

		const { messages, pending } = await chat();
		await chat(
			[hello, { role: "assistant", content: "", toolCalls: [save] }],
			["c2"],
		);

		expect(complete.mock.calls[0]?.[0].tools.map((tool) => tool.name)).toEqual([
			"look",
			"show",
		]);
		expect(write).not.toHaveBeenCalled();
		expect(pending).toEqual([]);
		expect(results(messages)[0]?.[1].error).toContain("not available");
	});

	it.each([
		["wrong input", { value: 1 }],
		["unparsed arguments", "{not json"],
	])("tells the model about %s without asking the user", async (_l, input) => {
		const { chat } = setUp([ask({ ...save, input })]);

		const { messages, pending } = await chat();

		expect(write).not.toHaveBeenCalled();
		expect(pending).toEqual([]);
		expect(results(messages)[0]?.[1]).toHaveProperty("error");
	});

	it("reports an unexpected failure without its details", async () => {
		const failure = new Error("secret connection string");
		read.mockRejectedValueOnce(failure);
		const { chat } = setUp([ask(look)]);

		const { messages } = await chat();

		expect(results(messages)[0]?.[1]).toEqual({ error: "The tool failed" });
		expect(onError).toHaveBeenCalledWith(failure);
	});
});

describe("the system prompt", () => {
	it("says what drillbox is and to look things up in its documentation", async () => {
		const { chat, complete } = setUp([say("Ok")]);

		await chat();

		const system = complete.mock.calls[0]?.[0].system;
		expect(system).toMatch("self-hosted");
		expect(system).toMatch("no coding challenges yet");
		expect(system).toMatch("search_docs");
	});

	it("has the model fetch what it tells, and not repeat the card", async () => {
		const { chat, complete } = setUp([say("Ok")]);

		await chat();

		const system = complete.mock.calls[0]?.[0].system;
		expect(system).toMatch("call the tool every time");
		expect(system).toMatch("do not list");
		// A model given the words to say says them, and skips the tool.
		expect(system).not.toMatch("shown above");
	});

	it.each([
		["nudge", /one short nudge/],
		["guided", /step by step/],
		["full", /complete solution/],
	] as const)("follows the %s hint style", async (hints, expected) => {
		await preferences.update("ada", { assistant: { hints } });
		const { chat, complete } = setUp([say("Hello")]);

		await chat();

		expect(complete.mock.calls[0]?.[0].system).toMatch(expected);
	});
});

describe("a call the user cancels", () => {
	it("is not run and is not asked about again", async () => {
		const { chat } = setUp([ask(save), say("Left as it was")]);
		const first = await chat();

		const second = await chat(first.messages, [], [save.id]);

		expect(write).not.toHaveBeenCalled();
		expect(second.pending).toEqual([]);
		expect(results(second.messages)).toEqual([
			[save.id, { error: "The user did not approve this call" }],
		]);
		expect(second.messages.at(-1)).toMatchObject({
			content: "Left as it was",
		});
	});

	it("wins over an approval of the same call", async () => {
		const { chat } = setUp([ask(save), say("Ok")]);
		const first = await chat();

		await chat(first.messages, [save.id], [save.id]);

		expect(write).not.toHaveBeenCalled();
	});
});

describe("a conversation with plain answers in it", () => {
	const earlier: ChatMessage[] = [
		hello,
		{ role: "assistant", content: "Hello" },
		hello,
	];

	it("still runs the tools asked for next", async () => {
		const { chat } = setUp([ask(look), say("Ok")]);

		const { messages } = await chat(earlier);

		expect(results(messages)).toEqual([["c1", { owner: "ada" }]]);
	});

	it("gives the model null for a tool that returns nothing", async () => {
		const quiet: Tool = {
			name: "quiet",
			description: "Quiet.",
			resource: "profile",
			access: "read",
			inputSchema: z.object({}),
			run: async () => undefined,
		};
		const call: ToolCall = { id: "c9", name: "quiet", input: {} };
		const { chat } = setUp([ask(call), say("Ok")], {}, [quiet]);

		const { messages } = await chat();

		expect(results(messages)).toEqual([["c9", null]]);
	});
});
