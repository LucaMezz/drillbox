import { parseInstanceConfig } from "@drillbox/core/config";
import type { Mailer } from "@drillbox/core/mail";
import type { Database } from "@drillbox/db";
import { afterEach, describe, expect, it, vi } from "vitest";

import { keyAccess } from "./access";

import { createAuth } from "./index";

function optionsFor(publicUrl: string, file: unknown = {}, mailer?: Mailer) {
	return createAuth({
		mailer,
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

describe("what createAuth writes to the log", () => {
	afterEach(() => {
		vi.restoreAllMocks();
	});

	it("reports a mail that could not be sent, without failing the request", async () => {
		const failure = new Error("connection refused");
		const error = vi.spyOn(console, "error").mockImplementation(() => {});
		const { emailAndPassword } = optionsFor(
			"http://localhost:3000",
			{},
			{ send: () => Promise.reject(failure) },
		);
		const user = { email: "ada@example.com" } as never;

		await emailAndPassword.sendResetPassword?.({
			user,
			url: "http://localhost:3001/reset",
			token: "t",
		});

		await vi.waitFor(() =>
			expect(error).toHaveBeenCalledWith(
				'Could not send "Reset your drillbox password"',
				failure,
			),
		);
	});

	it.each([
		["error", "error"],
		["warn", "warn"],
		["debug", "info"],
	] as const)(
		"keeps error stacks but no other details at %s",
		(level, method) => {
			const write = vi.spyOn(console, method).mockImplementation(() => {});
			const { logger } = optionsFor("http://localhost:3000");
			const withoutStack = Object.assign(new Error("no stack"), {
				stack: undefined,
			});

			logger.log(level, "Failed", { state: "secret" }, withoutStack);

			expect(write).toHaveBeenCalledWith("[Better Auth] Failed no stack");
		},
	);
});

describe("keyAccess", () => {
	it("grants nothing to a key without permissions", () => {
		expect(keyAccess(null)("profile", "read")).toBe(false);
	});
});
