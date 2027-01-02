import type { Auth } from "@drillbox/auth";
import type { DrizzleAccessKeyRepository } from "@drillbox/db/repositories/access-keys";
import { describe, expect, it } from "vitest";

import { BetterAuthAccessKeys } from "./access-keys";

const row = {
	id: "k1",
	name: null,
	start: null,
	createdAt: new Date("2027-01-01T00:00:00Z"),
	lastRequest: null,
	expiresAt: null,
};

function keysWith(permissions: string | null) {
	const repository = {
		listByUser: async () => [{ ...row, permissions }],
	} as unknown as DrizzleAccessKeyRepository;
	return new BetterAuthAccessKeys({} as Auth, repository);
}

describe("BetterAuthAccessKeys.list", () => {
	it.each([
		["none stored", null],
		["a resource no longer known", '{"gone":["read"]}'],
		["an action no longer known", '{"profile":["purge"]}'],
	])("shows no permissions with %s", async (_label, stored) => {
		const [key] = await keysWith(stored).list("ada");

		expect(key).toMatchObject({ name: "", prefix: "", permissions: {} });
	});
});
