import { describe, expect, it } from "vitest";

import { instanceConfig } from "@/testing/render";

import { ssoErrorMessage } from "./sso-error";

describe("ssoErrorMessage", () => {
	it.each(["__proto__", "constructor", "unheard_of"])(
		"has a general message for %s, which anyone can put in the address",
		(code) => {
			expect(ssoErrorMessage(code, instanceConfig())).toBe(
				"Signing in with that provider did not work. Try again.",
			);
		},
	);

	it("names a way in to an account that is not linked, if there is one", () => {
		const message = (passwordLogin: boolean) =>
			ssoErrorMessage("account_not_linked", instanceConfig({ passwordLogin }));
		expect(message(true)).toContain("Sign in with your password");
		expect(message(false)).not.toMatch(/password|settings/);
		expect(message(false)).toContain("Ask the person who runs this server");
	});

	it("tells an unverified email from a closed sign-up", () => {
		const message = (code: string) => ssoErrorMessage(code, instanceConfig());
		expect(message("provider_email_not_verified")).toContain(
			"does not report your email address as verified",
		);
		expect(message("signup_not_allowed")).toContain("new accounts");
		expect(message("email_not_verified")).toContain("link we sent");
	});
});
