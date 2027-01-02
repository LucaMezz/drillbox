import type { Tool } from "@drillbox/core/tools";
import { describe, expect, it, vi } from "vitest";
import { z } from "zod";

import { OpenAiCompatibleProvider } from "./index";

const tool: Tool = {
	name: "save",
	description: "Save.",
	resource: "preferences",
	access: "write",
	inputSchema: z.object({ value: z.string() }),
	run: async () => null,
};

const empty = {
	system: "Be brief.",
	messages: [],
	tools: [],
	signal: new AbortController().signal,
};

function setUp(message: object, apiKey?: string, status = 200) {
	const fetch = vi.fn<typeof globalThis.fetch>(async () =>
		Response.json({ choices: [{ message }] }, { status }),
	);
	const provider = new OpenAiCompatibleProvider(
		{ baseUrl: "http://llm:11434/v1/", apiKey, model: "llama" },
		fetch,
	);
	const sent = () => {
		const [url, init] = fetch.mock.calls[0] ?? [];
		return {
			url: String(url),
			headers: new Headers(init?.headers),
			body: JSON.parse(String(init?.body)),
		};
	};
	return { provider, fetch, sent };
}

describe("the request", () => {
	it("stops when the caller does", async () => {
		const { provider, fetch } = setUp({ content: "ok" });
		const caller = new AbortController();

		await provider.complete({ ...empty, signal: caller.signal });
		const signal = fetch.mock.calls[0]?.[1]?.signal;
		expect(signal?.aborted).toBe(false);
		caller.abort();

		expect(signal?.aborted).toBe(true);
	});

	it("sends the conversation and the tools", async () => {
		const { provider, sent } = setUp({ content: "ok" }, "sk-test");

		await provider.complete({
			...empty,
			tools: [tool],
			messages: [
				{ role: "user", content: "Hi" },
				{
					role: "assistant",
					content: "",
					toolCalls: [
						{ id: "c1", name: "save", input: { value: "x" } },
						{ id: "c2", name: "save", input: "{bad" },
					],
				},
				{ role: "tool", toolCallId: "c1", content: "null" },
				{ role: "assistant", content: "Done" },
			],
		});

		const { url, headers, body } = sent();
		expect(url).toBe("http://llm:11434/v1/chat/completions");
		expect(headers.get("authorization")).toBe("Bearer sk-test");
		expect(body.model).toBe("llama");
		expect(body.messages).toEqual([
			{ role: "system", content: "Be brief." },
			{ role: "user", content: "Hi" },
			{
				role: "assistant",
				content: "",
				tool_calls: [
					{
						id: "c1",
						type: "function",
						function: { name: "save", arguments: '{"value":"x"}' },
					},
					{
						id: "c2",
						type: "function",
						function: { name: "save", arguments: "{}" },
					},
				],
			},
			{ role: "tool", tool_call_id: "c1", content: "null" },
			{ role: "assistant", content: "Done" },
		]);
		expect(body.tools).toMatchObject([
			{
				type: "function",
				function: {
					name: "save",
					description: "Save.",
					parameters: { type: "object", required: ["value"] },
				},
			},
		]);
	});

	it("leaves out the key and the tools when there are none", async () => {
		const { provider, sent } = setUp({ content: "ok" });

		await provider.complete(empty);

		expect(sent().headers.has("authorization")).toBe(false);
		expect(sent().body).not.toHaveProperty("tools");
	});
});

describe("the response", () => {
	const called = (args: string) => ({
		content: null,
		tool_calls: [{ id: "c1", function: { name: "save", arguments: args } }],
	});

	it.each([
		["JSON", '{"value":"x"}', { value: "x" }],
		["empty", "", {}],
		["broken", "{bad", "{bad"],
	])("reads %s tool arguments", async (_label, args, input) => {
		const { provider } = setUp(called(args));

		expect(await provider.complete(empty)).toEqual({
			content: "",
			toolCalls: [{ id: "c1", name: "save", input }],
		});
	});

	it("reads a plain answer", async () => {
		const { provider } = setUp({ content: "Hello" });

		expect(await provider.complete(empty)).toEqual({
			content: "Hello",
			toolCalls: [],
		});
	});

	it("throws with the status when the endpoint refuses", async () => {
		const { provider } = setUp({}, undefined, 401);

		await expect(provider.complete(empty)).rejects.toThrow("401");
	});
});

describe("a call without an id", () => {
	it("is passed on with an empty one, for the agent to name", async () => {
		const { provider } = setUp({
			content: null,
			tool_calls: [{ function: { name: "save", arguments: "{}" } }],
		});

		const reply = await provider.complete(empty);

		expect(reply.toolCalls).toEqual([{ id: "", name: "save", input: {} }]);
	});
});
