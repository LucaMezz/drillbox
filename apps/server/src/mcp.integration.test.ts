import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { captureOutput } from "./testing/output";
import { newEmail, startServer, type TestServer } from "./testing/server";

let server: TestServer;
beforeAll(async () => {
	server = await startServer();
});
afterAll(() => server.close());

const read = {
	profile: ["read"],
	preferences: ["read"],
	accessKeys: ["read"],
	docs: ["read"],
};
const readAndWrite = { ...read, preferences: ["read", "write"] };

async function createKey(permissions: object) {
	const browser = server.client();
	const email = newEmail();
	await browser.signUp(email);
	const response = await browser.post("/api-reference/accessKeys/create", {
		name: "Laptop",
		permissions,
	});
	const { key, token } = (await response.json()) as {
		key: { id: string };
		token: string;
	};
	return { browser, email, id: key.id, token };
}

async function connect(token: string) {
	const client = new Client({ name: "test", version: "1.0.0" });
	const transport = new StreamableHTTPClientTransport(
		new URL("/mcp", server.url),
		{ requestInit: { headers: { authorization: `Bearer ${token}` } } },
	);
	await client.connect(transport as Parameters<typeof client.connect>[0]);
	return client;
}

const ping = JSON.stringify({ jsonrpc: "2.0", id: 1, method: "ping" });

function post(token: string | undefined, body = ping, path = "/mcp") {
	return fetch(new URL(path, server.url), {
		method: "POST",
		headers: {
			accept: "application/json, text/event-stream",
			"content-type": "application/json",
			...(token && { authorization: `Bearer ${token}` }),
		},
		body,
	});
}

describe("/mcp", () => {
	it("gives a client the tools and the data of the key's owner", async () => {
		const { email, token } = await createKey(read);
		const client = await connect(token);

		const { tools } = await client.listTools();
		expect(tools.map(({ name }) => name)).toEqual([
			"get_profile",
			"get_preferences",
			"list_access_keys",
			"search_docs",
		]);
		const profile = await client.callTool({ name: "get_profile" });
		expect(JSON.stringify(profile.content)).toContain(email);
		const docs = await client.callTool({
			name: "search_docs",
			arguments: { query: "single sign-on" },
		});
		expect(JSON.stringify(docs.content)).toContain("Single sign-on");
		await client.close();
	});

	it("changes preferences with a write key, and not with a read key", async () => {
		const change = {
			name: "update_preferences",
			arguments: { theme: "light" },
		};
		const reader = await createKey(read);
		const writer = await createKey(readAndWrite);
		const theme = async ({ browser }: typeof reader) => {
			const response = await browser.post("/api-reference/preferences/get");
			return ((await response.json()) as { theme: string }).theme;
		};

		const readClient = await connect(reader.token);
		const writeClient = await connect(writer.token);
		expect((await readClient.callTool(change)).isError).toBe(true);
		expect((await writeClient.callTool(change)).isError).toBeFalsy();

		expect(await theme(reader)).toBe("dark");
		expect(await theme(writer)).toBe("light");
		await Promise.all([readClient.close(), writeClient.close()]);
	});

	it("refuses a missing key, a session cookie and a revoked key", async () => {
		const { browser, id, token } = await createKey(read);
		expect((await post(token)).status).toBe(200);

		expect((await post(undefined)).status).toBe(401);
		expect((await browser.post("/mcp")).status).toBe(401);
		await browser.post("/api-reference/accessKeys/revoke", { id });
		expect((await post(token)).status).toBe(401);
	});

	it("does not exist when the instance turns it off", async () => {
		const { token } = await createKey(read);
		const off = await startServer({ mcp: { enabled: false } });
		const response = await fetch(new URL("/mcp", off.url), {
			method: "POST",
			headers: { authorization: `Bearer ${token}` },
		});
		await off.close();
		expect(response.status).toBe(404);
	});

	it("limits the body whatever its declared type", async () => {
		const { token } = await createKey(read);
		const large = JSON.stringify({ padding: "x".repeat(200_000) });

		for (const type of ["application/json", "text/plain; application/json"]) {
			const response = await fetch(new URL("/mcp", server.url), {
				method: "POST",
				headers: {
					accept: "application/json, text/event-stream",
					authorization: `Bearer ${token}`,
					"content-type": type,
				},
				body: large,
			});
			expect(response.status).toBe(413);
			expect(await response.json()).toMatchObject({ jsonrpc: "2.0" });
		}
	});

	it("never prints an access key", async () => {
		const { token } = await createKey(read);
		const secret = token.slice("dbx_".length);

		const output = await captureOutput(async () => {
			expect((await post(token)).status).toBe(200);
			expect((await post(`${token}x`)).status).toBe(401);
			await post(token, ping, `/mcp?key=${token}`);
			await post(token, ping, `/mcp/${token}`);
			const malformed = await post(token, `"${token}`);
			expect(malformed.status).toBe(400);
			expect(await malformed.text()).not.toContain(secret.slice(0, 5));
		});

		expect(output).toContain("/mcp");
		expect(output).not.toContain(secret);
		// Parse errors quote the start of the body.
		expect(output).not.toContain(secret.slice(0, 5));
	});
});
