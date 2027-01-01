import { describe, expect, it } from "vitest";

import { ssoErrorMessage } from "./sso-error";

describe("ssoErrorMessage", () => {
	it.each(["__proto__", "constructor", "unheard_of"])(
		"has a general message for %s, which anyone can put in the address",
		(code) => {
			expect(ssoErrorMessage(code)).toBe(
				"Signing in with that provider did not work. Try again.",
			);
		},
	);
});
