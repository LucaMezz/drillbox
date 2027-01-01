import { describe, expect, it } from "vitest";

import { AuthError, unwrap } from "./auth-result";

describe("unwrap", () => {
	it("returns the data of a successful call", async () => {
		await expect(
			unwrap(Promise.resolve({ data: { ok: true }, error: null })),
		).resolves.toEqual({ ok: true });
	});

	it("throws an explanation for a known error code", async () => {
		const failed = unwrap(
			Promise.resolve({
				data: null,
				error: {
					code: "INVALID_EMAIL_OR_PASSWORD",
					message: "Invalid email or password",
					status: 401,
				},
			}),
		);

		await expect(failed).rejects.toBeInstanceOf(AuthError);
		await expect(failed).rejects.toMatchObject({
			code: "INVALID_EMAIL_OR_PASSWORD",
			message: "Email or password is incorrect.",
		});
	});

	it("keeps the server's message for an unknown code", async () => {
		await expect(
			unwrap(
				Promise.resolve({
					data: null,
					error: { code: "ODD", message: "Something odd", status: 400 },
				}),
			),
		).rejects.toThrow("Something odd");
	});

	it("explains a rate limit, which has no code", async () => {
		await expect(
			unwrap(Promise.resolve({ data: null, error: { status: 429 } })),
		).rejects.toThrow("Too many attempts. Wait a moment and try again.");
	});

	it("has a message even when the server gives none", async () => {
		await expect(
			unwrap(Promise.resolve({ data: null, error: { status: 500 } })),
		).rejects.toThrow("The server could not be reached. Try again.");
	});
});
