import { parseInstanceConfig } from "@drillbox/core/config";
import type { Database } from "@drillbox/db";
import { describe, expect, it } from "vitest";

import { createAuth } from "./index";

function optionsFor(publicUrl: string, file: unknown = {}) {
	return createAuth({
		config: parseInstanceConfig({ file, env: {} }),
		database: {} as Database,
		secret: "test-secret-that-is-at-least-32-characters",
		publicUrl,
		trustedOrigins: ["http://localhost:3001"],
		webOrigin: publicUrl,
	}).options;
}

describe("createAuth", () => {
	it("trusts only the given origins", () => {
		expect(optionsFor("http://localhost:3000").trustedOrigins).toEqual([
			"http://localhost:3001",
		]);
	});

	it.each([
		["http://192.168.1.20:3001", false],
		["https://drillbox.example.com", true],
	])("for %s, sets secure cookies: %s", (publicUrl, secure) => {
		expect(optionsFor(publicUrl).advanced.useSecureCookies).toBe(secure);
	});

	it("renews one-day sessions before they end", () => {
		const { session } = optionsFor("http://localhost:3000", {
			auth: { sessionDays: 1 },
		});
		expect(session.updateAge).toBeLessThan(session.expiresIn);
	});
});
