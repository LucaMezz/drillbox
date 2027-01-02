import { describe, expect, it } from "vitest";

import { createAccessKeySchema } from "./index";

describe("createAccessKeySchema", () => {
	const valid = { name: " Laptop ", permissions: { profile: ["read"] } };

	it("trims the name", () => {
		expect(createAccessKeySchema.parse(valid).name).toBe("Laptop");
	});

	it.each([
		{ ...valid, name: " " },
		{ ...valid, permissions: {} },
		{ ...valid, permissions: { profile: [] } },
		{ ...valid, permissions: { profile: ["write"] } },
		{ ...valid, permissions: { preferences: ["read", "read"] } },
		{ ...valid, permissions: { billing: ["read"] } },
		{ ...valid, expiresInDays: 0 },
		{ ...valid, expiresInDays: 1.5 },
	])("rejects %j", (input) => {
		expect(createAccessKeySchema.safeParse(input).success).toBe(false);
	});
});
