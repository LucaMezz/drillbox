import { describe, expect, it } from "vitest";

import { accountFailure } from "./account-failure";

describe("accountFailure", () => {
	it.each([
		[{}, undefined],
		[{ emailChange: true }, undefined],
		[{ emailChange: true, error: "TOKEN_EXPIRED" }, "emailChange"],
		[{ linkFailed: true, error: "access_denied" }, "link"],
	] as const)("reads %o", (search, expected) => {
		expect(accountFailure(search)).toBe(expected);
	});
});
