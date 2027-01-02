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

async function createKey(client: Client, scopes: string[]) {
	const { body } = await call(client, "accessKeys/create", {
		name: "Laptop",
		scopes,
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

		const { key, token } = await createKey(ada, ["read"]);

		expect(await accessKeys.verify(token)).toMatchObject({ scopes: ["read"] });
		const listed = await call(ada, "accessKeys/list");
		expect(listed.body).toEqual([{ ...key, lastUsedAt: expect.any(String) }]);
		expect(JSON.stringify(listed.body)).not.toContain(token);

		await call(ada, "accessKeys/revoke", { id: key.id });
		expect(await accessKeys.verify(token)).toBeNull();
	});

	it("keeps one user's keys from another", async () => {
		const ada = await signedUp();
		const grace = await signedUp();
		const { key, token } = await createKey(ada, ["read", "write"]);

		expect((await call(grace, "accessKeys/list")).body).toEqual([]);
		const revoked = await call(grace, "accessKeys/revoke", {
			id: key.id,
		});

		expect(revoked.status).toBe(404);
		expect(await server.services.api.accessKeys.verify(token)).not.toBeNull();
	});

	it("disappear with the account", async () => {
		const ada = await signedUp();
		const { token } = await createKey(ada, ["read"]);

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
