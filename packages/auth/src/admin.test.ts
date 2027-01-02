import { describe, expect, it, vi } from "vitest";

import { ensureAdmin } from "./admin";
import type { Auth } from "./index";

const admin = {
	name: "Ada",
	email: "ada@example.com",
	password: "correct horse battery",
};

/** An auth whose account creation fails, as it does when another one wins. */
function setUp(foundAfterwards: object | null) {
	const updateUser = vi.fn(async () => {});
	const findUserByEmail = vi
		.fn()
		.mockResolvedValueOnce(null)
		.mockResolvedValue(foundAfterwards);
	const failure = new Error("duplicate key");
	const auth = {
		$context: Promise.resolve({
			internalAdapter: { findUserByEmail, updateUser },
		}),
		api: { createUser: vi.fn().mockRejectedValue(failure) },
	} as unknown as Auth;
	return { auth, updateUser, failure };
}

describe("ensureAdmin, when creating the account fails", () => {
	it("takes the account another instance created just now", async () => {
		const { auth, updateUser } = setUp({
			user: { id: "u1", emailVerified: true },
			accounts: [{ providerId: "credential" }],
		});

		expect(await ensureAdmin({ auth }, admin)).toBe("present");
		expect(updateUser).toHaveBeenCalledWith("u1", { role: "admin" });
	});

	it("reports the failure when there is still no account", async () => {
		const { auth, failure } = setUp(null);

		await expect(ensureAdmin({ auth }, admin)).rejects.toBe(failure);
	});
});
