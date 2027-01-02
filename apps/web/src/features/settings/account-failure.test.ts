import { describe, expect, it } from "vitest";

import { accountFailure } from "./account-failure";

describe("accountFailure", () => {
	it.each([
		[{}, undefined],
		[{ emailChange: true }, undefined],
		[{ emailChange: true, error: "TOKEN_EXPIRED" }, "emailChange"],
		[{ linkFailed: true, error: "access_denied" }, "link"],
	] as const)("reads %o", (search, expected) => {
		expect(accountFailure(search)?.flow).toBe(expected);
	});

	it.each([
		[
			"unable_to_link_account",
			"does not report your email address as verified",
		],
		["email_does_not_match", "another email address"],
		[
			"account_already_linked_to_different_user",
			"already linked to another account",
		],
		["constructor", "Try again"],
		[undefined, "Try again"],
	])("says why linking failed with %s", (error, expected) => {
		expect(accountFailure({ linkFailed: true, error })?.message).toContain(
			expected,
		);
	});
});
