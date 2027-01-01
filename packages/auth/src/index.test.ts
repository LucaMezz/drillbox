import type { Database } from "@drillbox/db";
import { describe, expect, it } from "vitest";

import { createAuth } from "./index";

const env = {
	BETTER_AUTH_URL: "http://localhost:3000",
	BETTER_AUTH_SECRET: "test-secret-that-is-at-least-32-characters",
	CORS_ORIGIN: "http://localhost:3001",
};

const { options } = createAuth(env, {} as Database, ["app://desktop"]);

describe("createAuth", () => {
	it("trusts only the web origin and the given desktop origins", () => {
		expect(options.trustedOrigins).toEqual([env.CORS_ORIGIN, "app://desktop"]);
	});

	it("sets secure, http-only cookies", () => {
		expect(options.advanced.defaultCookieAttributes).toMatchObject({
			secure: true,
			httpOnly: true,
		});
	});

	it("enables email and password sign-in", () => {
		expect(options.emailAndPassword.enabled).toBe(true);
	});
});
