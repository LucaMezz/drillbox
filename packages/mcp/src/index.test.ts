import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import {
	type AccessKeyRecord,
	type AccessKeyRepository,
	AccessKeyService,
	type Scope,
} from "@drillbox/core/access-keys";
import {
	type Preferences,
	PreferencesService,
} from "@drillbox/core/preferences";
import { accountTools, ToolRegistry } from "@drillbox/core/tools";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createMcpHandler } from "./index";

class MemoryKeys implements AccessKeyRepository {
	private records: AccessKeyRecord[] = [];
	async insert(record: AccessKeyRecord) {
		this.records.push(record);
	}
	async listByUser(userId: string) {
		return this.records.filter((record) => record.userId === userId);
	}
	async delete(userId: string, id: string) {
		const before = this.records.length;
		this.records = this.records.filter(
			(record) => record.id !== id || record.userId !== userId,
		);
		return this.records.length < before;
	}
	async findByHash(hash: string) {
		return this.records.find((record) => record.hash === hash) ?? null;
	}
	async touch() {}
}

let now: Date;
let accessKeys: AccessKeyService;
let preferences: PreferencesService;
let registry: ToolRegistry;
let server: Server;
let url: URL;
let parseBody: boolean;
const onError = vi.fn();
const clients: Client[] = [];
const findUser = vi.fn(async (id: string) => ({
	id,
	name: `Name of ${id}`,
	email: `${id}@example.com`,
}));

beforeEach(async () => {
	now = new Date("2027-01-01T00:00:00Z");
	parseBody = false;
	const saved = new Map<string, Preferences>();
	preferences = new PreferencesService({
		find: async (userId) => saved.get(userId) ?? null,
		save: async (userId, value) => {
			saved.set(userId, value);
		},
	});
	accessKeys = new AccessKeyService(new MemoryKeys(), () => now);
	registry = new ToolRegistry(
		accountTools({ users: { find: findUser }, preferences, accessKeys }),
	);
	const handler = createMcpHandler({
		registry,
		accessKeys,
		preferences,
		onError,
	});
	server = createServer(async (req, res) => {
		let body: unknown;
		if (parseBody && req.method === "POST") {
			const chunks: Buffer[] = [];
			for await (const chunk of req) chunks.push(chunk);
			body = JSON.parse(Buffer.concat(chunks).toString());
		}
		await handler(req, res, body);
	});
	await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
	const { port } = server.address() as AddressInfo;
	url = new URL(`http://127.0.0.1:${port}/mcp`);
});

afterEach(async () => {
	await Promise.all(clients.splice(0).map((client) => client.close()));
	server.closeAllConnections();
	server.close();
	vi.clearAllMocks();
});

function createKey(scopes: Scope[], userId = "ada", expiresInDays?: number) {
	return accessKeys.create(userId, { name: "test", scopes, expiresInDays });
}

async function connect(token: string) {
	const client = new Client({ name: "test", version: "1.0.0" });
	await client.connect(
		new StreamableHTTPClientTransport(url, {
			requestInit: { headers: { authorization: `Bearer ${token}` } },
		}),
	);
	clients.push(client);
	return client;
}

async function toolNames(client: Client) {
	return (await client.listTools()).tools.map((tool) => tool.name).sort();
}

async function call(client: Client, name: string, args = {}) {
	const result = await client.callTool({ name, arguments: args });
	const [first] = result.content as { text: string }[];
	return { isError: result.isError ?? false, text: first?.text ?? "" };
}

const readTools = ["get_preferences", "get_profile", "list_access_keys"];

describe("authentication", () => {
	async function post(authorization?: string) {
		return fetch(url, {
			method: "POST",
			headers: {
				"content-type": "application/json",
				accept: "application/json, text/event-stream",
				...(authorization && { authorization }),
			},
			body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" }),
		});
	}

	it.each([
		["no header", undefined],
		["another scheme", "Basic abc"],
		["an unknown key", "Bearer dbx_nope"],
	])("answers 401 with %s", async (_label, authorization) => {
		const response = await post(authorization);

		expect(response.status).toBe(401);
		expect(response.headers.get("www-authenticate")).toBe("Bearer");
	});

	it("answers 401 to an expired key", async () => {
		const { token } = await createKey(["read"], "ada", 1);
		now = new Date("2027-01-03T00:00:00Z");

		expect((await post(`Bearer ${token}`)).status).toBe(401);
	});

	it("answers 401 to a revoked key", async () => {
		const { key, token } = await createKey(["read"]);
		await accessKeys.revoke("ada", key.id);

		expect((await post(`Bearer ${token}`)).status).toBe(401);
	});

	it("answers a generic 500 when the key cannot be checked", async () => {
		const failure = new Error("select * from access_key failed");
		vi.spyOn(accessKeys, "verify").mockRejectedValueOnce(failure);

		const response = await post("Bearer dbx_any");

		expect(response.status).toBe(500);
		expect(await response.text()).not.toContain("access_key");
		expect(onError).toHaveBeenCalledWith(failure);
	});

	it("answers 405 to anything but POST, as the endpoint is stateless", async () => {
		const { token } = await createKey(["read"]);

		const response = await fetch(url, {
			headers: { authorization: `Bearer ${token}` },
		});

		expect(response.status).toBe(405);
		expect(response.headers.get("allow")).toBe("POST");
	});
});

describe("tools", () => {
	it.each<[Scope[], string[]]>([
		[["read"], readTools],
		[["write"], ["update_preferences"]],
		[
			["read", "write"],
			[...readTools, "update_preferences"],
		],
	])("lists what the scopes %j allow", async (scopes, names) => {
		const client = await connect((await createKey(scopes)).token);

		expect(await toolNames(client)).toEqual([...names].sort());
	});

	it("describes the input and whether the tool only reads", async () => {
		const client = await connect((await createKey(["write"])).token);

		const [tool] = (await client.listTools()).tools;

		expect(tool?.annotations).toEqual({ readOnlyHint: false });
		expect(tool?.inputSchema).toMatchObject({
			type: "object",
			properties: { theme: { enum: ["light", "dark", "system"] } },
		});
	});

	it("runs a tool as the owner of the key", async () => {
		const client = await connect((await createKey(["read"], "grace")).token);

		const result = await call(client, "get_profile");

		expect(JSON.parse(result.text)).toMatchObject({ id: "grace" });
	});

	it("runs a write tool, even one that the agent would confirm", async () => {
		const client = await connect((await createKey(["write"])).token);

		await call(client, "update_preferences", { theme: "light" });

		expect((await preferences.get("ada")).theme).toBe("light");
	});

	it("accepts a body that the server has already parsed", async () => {
		parseBody = true;
		const client = await connect((await createKey(["read"])).token);

		expect(await toolNames(client)).toEqual(readTools);
	});

	it("refuses a write tool to a read key", async () => {
		const client = await connect((await createKey(["read"])).token);

		const result = await call(client, "update_preferences", { theme: "light" });

		expect(result.isError).toBe(true);
		expect((await preferences.get("ada")).theme).toBe("dark");
	});

	it("hides and refuses a tool that is off", async () => {
		await preferences.update("ada", {
			assistant: { tools: { get_profile: "off" } },
		});
		const client = await connect((await createKey(["read"])).token);

		expect(await toolNames(client)).not.toContain("get_profile");
		expect((await call(client, "get_profile")).isError).toBe(true);
		expect(findUser).not.toHaveBeenCalled();
	});

	it("returns bad input as a tool error", async () => {
		const client = await connect((await createKey(["write"])).token);

		const result = await call(client, "update_preferences", { theme: "pink" });

		expect(result.isError).toBe(true);
		expect(result.text).toContain("theme");
	});

	it("reports an unexpected failure without its details", async () => {
		const failure = new Error("password authentication failed for db");
		findUser.mockRejectedValueOnce(failure);
		const client = await connect((await createKey(["read"])).token);

		const result = await call(client, "get_profile");

		expect(result).toEqual({ isError: true, text: "The tool failed" });
		expect(onError).toHaveBeenCalledWith(failure);
	});

	it("does not leak why the tools could not be listed", async () => {
		const failure = new Error("select * from preferences, params: ada");
		const client = await connect((await createKey(["read"])).token);
		vi.spyOn(preferences, "get").mockRejectedValueOnce(failure);

		await expect(client.listTools()).rejects.toThrow(
			/^MCP error -32603: The tools could not be listed$/,
		);
		expect(onError).toHaveBeenCalledWith(failure);
	});
});
