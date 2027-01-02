import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { newEmail, startServer, type TestServer } from "./testing/server";

let server: TestServer;

beforeAll(async () => {
	server = await startServer();
});
afterAll(() => server.close());

async function signedUp() {
	const client = server.client();
	await client.signUp(newEmail());
	return client;
}
type Client = Awaited<ReturnType<typeof signedUp>>;

async function call(client: Client, procedure: string, input: unknown = {}) {
	const response = await client.post(`/api-reference/${procedure}`, input);
	return { status: response.status, body: await response.json() };
}

const read = { profile: ["read"] };

async function createKey(client: Client, permissions: object = read) {
	const { body } = await call(client, "accessKeys/create", {
		name: "Laptop",
		permissions,
		expiresInDays: 30,
	});
	return body as { key: { id: string }; token: string };
}

describe("preferences", () => {
	it("starts from the defaults and stores changes per user", async () => {
		const ada = await signedUp();
		const grace = await signedUp();

		await call(ada, "preferences/update", { theme: "light" });
		await call(ada, "preferences/update", { editor: { tabSize: 2 } });

		const { body } = await call(ada, "preferences/get");
		expect(body).toMatchObject({ theme: "light", editor: { tabSize: 2 } });
		const other = await call(grace, "preferences/get");
		expect(other.body).toMatchObject({ theme: "dark", editor: { tabSize: 4 } });
	});
});

describe("access keys", () => {
	it("stores a key that can be verified until it is revoked", async () => {
		const ada = await signedUp();
		const { accessKeys } = server.services.api;

		const { key, token } = await createKey(ada);

		const identity = await accessKeys.verify(token);
		expect(identity?.allows("profile", "read")).toBe(true);
		expect(identity?.allows("preferences", "read")).toBe(false);
		const listed = await call(ada, "accessKeys/list");
		expect(listed.body).toEqual([{ ...key, lastUsedAt: expect.any(String) }]);
		expect(JSON.stringify(listed.body)).not.toContain(token);

		await call(ada, "accessKeys/revoke", { id: key.id });
		expect(await accessKeys.verify(token)).toBeNull();
	});

	it("is a Better Auth API key with permissions", async () => {
		const ada = await signedUp();
		const { token } = await createKey(ada);

		const response = await server.client().post("/api/auth/api-key/verify", {});
		const { rows } = await server.services.db.$client.query(
			"select prefix, permissions from apikey where start = $1",
			[token.slice(0, 12)],
		);

		expect(response.status).toBe(404);
		expect(rows).toEqual([
			{ prefix: "dbx_", permissions: '{"profile":["read"]}' },
		]);
	});

	it("cannot be managed through the plugin's own endpoints", async () => {
		const ada = await signedUp();

		const created = await ada.post("/api/auth/api-key/create", { name: "x" });
		const listed = await ada.request("/api/auth/api-key/list");

		expect([created.status, listed.status]).toEqual([404, 404]);
	});

	it("accepts the longest name and lifetime offered", async () => {
		const ada = await signedUp();

		const { status } = await call(ada, "accessKeys/create", {
			name: "n".repeat(64),
			permissions: read,
			expiresInDays: 3650,
		});

		expect(status).toBe(200);
	});

	it("is not limited to a number of requests", async () => {
		const ada = await signedUp();
		const { token } = await createKey(ada);
		const { accessKeys } = server.services.api;

		for (let request = 0; request < 15; request += 1) {
			expect(await accessKeys.verify(token)).not.toBeNull();
		}
	});

	it("stops working once it expires", async () => {
		const ada = await signedUp();
		const { key, token } = await createKey(ada);

		await server.services.db.$client.query(
			"update apikey set expires_at = now() - interval '1 second' where id = $1",
			[key.id],
		);

		expect(await server.services.api.accessKeys.verify(token)).toBeNull();
	});

	it("keeps one user's keys from another", async () => {
		const ada = await signedUp();
		const grace = await signedUp();
		const { key, token } = await createKey(ada);

		expect((await call(grace, "accessKeys/list")).body).toEqual([]);
		const revoked = await call(grace, "accessKeys/revoke", {
			id: key.id,
		});

		expect(revoked.status).toBe(404);
		expect(await server.services.api.accessKeys.verify(token)).not.toBeNull();
	});

	it("disappear with the account", async () => {
		const ada = await signedUp();
		const { token } = await createKey(ada);

		await ada.post("/api/auth/delete-user");

		expect(await server.services.api.accessKeys.verify(token)).toBeNull();
	});
});

describe("tools", () => {
	it("find the profile in the database", async () => {
		const ada = await signedUp();
		const user = await ada.user();

		const profile = await server.services.api.tools.run(
			"get_profile",
			{},
			{ userId: String(user?.id) },
		);

		expect(profile).toEqual({
			id: user?.id,
			name: "Ada",
			email: user?.email,
		});
	});
});

describe("who is there", () => {
	it("finds nobody by an id no account has", async () => {
		expect(await server.services.users.find("nobody")).toBeNull();
	});

	it("does not unlink anything without a session", async () => {
		const response = await server.client().post("/api/auth/unlink-account", {
			accountId: "nobody",
		});

		expect(response.status).toBe(401);
	});
});
