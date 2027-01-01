import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { newEmail, startServer, type TestServer } from "./testing/server";

const origin = "http://localhost:3001";
let server: TestServer;

beforeAll(async () => {
	server = await startServer();
});
afterAll(() => server.close());

describe("server", () => {
	it("answers the health check", async () => {
		const response = await server.client().request("/");
		expect(await response.text()).toBe("OK");
	});

	it("allows credentials from the web origin", async () => {
		const response = await server.client().request("/rpc/healthCheck", {
			method: "OPTIONS",
			headers: { origin, "access-control-request-method": "POST" },
		});
		expect(response.headers.get("access-control-allow-origin")).toBe(origin);
		expect(response.headers.get("access-control-allow-credentials")).toBe(
			"true",
		);
	});

	it("rejects private data without a session", async () => {
		const response = await server.client().post("/api-reference/privateData");
		expect(response.status).toBe(401);
	});

	it("serves private data to a signed-up user", async () => {
		const client = server.client();
		const email = newEmail();
		expect((await client.signUp(email)).status).toBe(200);

		const response = await client.post("/api-reference/privateData");

		expect(response.status).toBe(200);
		expect(await response.json()).toMatchObject({
			message: "This is private",
			user: { name: "Ada", email },
		});
	});

	it("rejects a wrong password", async () => {
		const email = newEmail();
		await server.client().signUp(email);
		const response = await server.client().signIn(email, "wrong-password");
		expect(response.status).toBe(401);
	});
});
