import { describe, expect, it } from "vitest";

import { instanceConfig } from "@/testing/render";

import { canUnlink } from "./sign-in-methods";

const password = { id: "account-1", providerId: "credential" };
const authentik = { id: "account-2", providerId: "authentik" };
const keycloak = { id: "account-3", providerId: "keycloak" };
const ssoProviders = [{ id: "authentik", name: "Authentik" }];

describe("canUnlink", () => {
	it.each([
		["a password that works", [authentik, password], {}, true],
		[
			"a password while password login is off",
			[authentik, password],
			{ passwordLogin: false },
			false,
		],
		["a provider the instance no longer has", [authentik, keycloak], {}, false],
		[
			"another configured provider",
			[authentik, keycloak],
			{ ssoProviders: [...ssoProviders, { id: "keycloak", name: "Keycloak" }] },
			true,
		],
		["nothing", [authentik], {}, false],
	])("with %s left", (_left, methods, overrides, expected) => {
		const config = instanceConfig({ ssoProviders, ...overrides });

		expect(canUnlink(authentik, methods, config)).toBe(expected);
	});
});
