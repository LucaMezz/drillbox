import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { createApp } from "./app";

// varlock reads its schema from the working directory, which is the repo root here.
vi.mock("./env.server", () => ({ ENV: process.env }));

const origin = "http://localhost:3001";
const email = `ada-${Date.now()}@example.com`;
const password = "correct-horse";

let baseUrl: string;
let close: () => void;

beforeAll(async () => {
	const server = createApp().listen(0);
	await new Promise((resolve) => server.once("listening", resolve));
	baseUrl = `http://localhost:${(server.address() as AddressInfo).port}`;
	close = () => server.close();
});

afterAll(() => close());

function post(path: string, body: unknown, cookie = "") {
	return fetch(`${baseUrl}${path}`, {
		method: "POST",
		headers: { "content-type": "application/json", origin, cookie },
		body: JSON.stringify(body),
	});
}

describe("server", () => {
	it("answers the health check", async () => {
		const response = await fetch(`${baseUrl}/`);
		expect(await response.text()).toBe("OK");
	});

	it("allows credentials from the web origin", async () => {
		const response = await fetch(`${baseUrl}/rpc/healthCheck`, {
			method: "OPTIONS",
			headers: { origin, "access-control-request-method": "POST" },
		});
		expect(response.headers.get("access-control-allow-origin")).toBe(origin);
		expect(response.headers.get("access-control-allow-credentials")).toBe(
			"true",
		);
	});

	it("rejects private data without a session", async () => {
		const response = await post("/api-reference/privateData", {});
		expect(response.status).toBe(401);
	});

	it("serves private data to a signed-up user", async () => {
		const signUp = await post("/api/auth/sign-up/email", {
			name: "Ada",
			email,
			password,
		});
		expect(signUp.status).toBe(200);
		const cookie = signUp.headers
			.getSetCookie()
			.map((value) => value.split(";")[0])
			.join("; ");

		const response = await post("/api-reference/privateData", {}, cookie);

		expect(response.status).toBe(200);
		expect(await response.json()).toMatchObject({
			message: "This is private",
			user: { name: "Ada", email },
		});
	});

	it("rejects a wrong password", async () => {
		const response = await post("/api/auth/sign-in/email", {
			email,
			password: "wrong-password",
		});
		expect(response.status).toBe(401);
	});
});
