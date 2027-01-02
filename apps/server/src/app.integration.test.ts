import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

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

	// The bodies a page can send to another origin without asking it first.
	it.each(["/rpc", "/api-reference"])(
		"refuses a form sent from another origin under %s",
		async (prefix) => {
			const client = server.client();
			await client.signUp(newEmail());
			const form = new FormData();
			form.append("data", JSON.stringify({ json: { theme: "light" } }));
			const encoded = new Response(
				prefix === "/rpc" ? form : new URLSearchParams({ theme: "light" }),
			);
			const type = encoded.headers.get("content-type") ?? "";
			const body = await encoded.text();
			const update = (from: string) =>
				client.request(`${prefix}/preferences/update`, {
					method: "POST",
					headers: { "content-type": type, origin: from },
					body,
				});
			const theme = async () => {
				const response = await client.post("/api-reference/preferences/get");
				return ((await response.json()) as { theme: string }).theme;
			};

			expect((await update("http://localhost:9999")).status).toBe(403);
			expect((await update("null")).status).toBe(403);
			expect(await theme()).toBe("dark");
			expect((await update(origin)).status).toBe(200);
			expect(await theme()).toBe("light");
		},
	);

	it("keeps tokens out of the request log", async () => {
		const lines: string[] = [];
		const record = (...parts: unknown[]) => {
			lines.push(
				parts
					.map((part) =>
						typeof part === "string" ? part : JSON.stringify(part),
					)
					.join(" "),
			);
			return true;
		};
		const spies = [
			vi.spyOn(console, "log").mockImplementation(record),
			vi.spyOn(console, "info").mockImplementation(record),
			vi.spyOn(console, "warn").mockImplementation(record),
			vi.spyOn(console, "error").mockImplementation(record),
			vi.spyOn(process.stdout, "write").mockImplementation(record),
		];
		const client = server.client();
		await client.request("/api/auth/reset-password/s3cret1?callbackURL=/");
		await client.request("/api/auth/verify-email?token=s3cret2");
		await client.request("/api/auth/callback/home?code=s3cret3&state=s3cret4");
		await new Promise((resolve) => setTimeout(resolve, 50));
		for (const spy of spies) spy.mockRestore();

		const output = lines.join("\n");
		expect(output).toContain("/api/auth/reset-password/");
		expect(output).toContain("/api/auth/callback/home");
		expect(output).toContain("[Better Auth] Failed to parse state");
		expect(output).not.toMatch(/s3cret\d/);
	});
});
