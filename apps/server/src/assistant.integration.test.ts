import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { json } from "node:stream/consumers";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { newEmail, startServer, type TestServer } from "./testing/server";

type ModelRequest = {
	authorization: string | undefined;
	model: string;
	messages: { role: string; content: string }[];
	tools: { function: { name: string } }[];
};

const requests: ModelRequest[] = [];

/** Asks for a theme change, and answers in words once that has a result. */
const model = createServer(async (req, res) => {
	const body = (await json(req)) as Omit<ModelRequest, "authorization">;
	requests.push({ authorization: req.headers.authorization, ...body });
	const answered = body.messages.at(-1)?.role === "tool";
	const message = answered
		? { content: "Done." }
		: {
				content: "",
				tool_calls: [
					{
						id: "call-1",
						function: {
							name: "update_preferences",
							arguments: '{"theme":"light"}',
						},
					},
				],
			};
	res.setHeader("content-type", "application/json");
	res.end(JSON.stringify({ choices: [{ message }] }));
});

let server: TestServer;
beforeAll(async () => {
	await new Promise<void>((resolve) => model.listen(0, resolve));
	const { port } = model.address() as AddressInfo;
	server = await startServer({
		assistant: {
			baseUrl: `http://localhost:${port}/v1`,
			apiKey: "model-key",
			model: "tiny",
		},
	});
});
afterAll(async () => {
	await server.close();
	model.close();
});

describe("assistant", () => {
	it("asks before changing something and does it once approved", async () => {
		const ada = server.client();
		await ada.signUp(newEmail());
		const chat = async (messages: unknown[], approved: string[] = []) => {
			const response = await ada.post("/api-reference/assistant/chat", {
				messages,
				approved,
			});
			expect(response.status).toBe(200);
			return (await response.json()) as {
				messages: { content: string }[];
				pending: { id: string; name: string }[];
			};
		};
		const theme = async () => {
			const response = await ada.post("/api-reference/preferences/get");
			return ((await response.json()) as { theme: string }).theme;
		};

		const asked = await chat([{ role: "user", content: "Use light mode" }]);
		expect(asked.pending).toMatchObject([
			{ id: "call-1", name: "update_preferences" },
		]);
		expect(await theme()).toBe("dark");

		const done = await chat(asked.messages, ["call-1"]);
		expect(done.pending).toEqual([]);
		expect(done.messages.at(-1)?.content).toBe("Done.");
		expect(await theme()).toBe("light");
		expect(requests[0]).toMatchObject({
			authorization: "Bearer model-key",
			model: "tiny",
		});
		expect(requests[0]?.tools.map((tool) => tool.function.name)).toContain(
			"get_profile",
		);
	});

	it("is absent unless configured", async () => {
		const plain = await startServer();
		const ada = plain.client();
		await ada.signUp(newEmail());
		const response = await ada.post("/api-reference/assistant/chat", {
			messages: [{ role: "user", content: "Hi" }],
			approved: [],
		});
		await plain.close();
		expect(response.status).toBe(403);
	});
});
