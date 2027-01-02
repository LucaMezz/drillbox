import { describe, expect, it } from "vitest";

import { ConfigError } from "../errors";
import {
	canCreateAccount,
	configWarnings,
	isEmailDomainAllowed,
	isUsableSignInMethod,
	mcpResource,
	parseInstanceConfig,
	publicInstanceConfig,
} from "./index";

const smtp = { host: "mail.example.com", from: "drillbox@example.com" };
const provider = {
	id: "authelia",
	name: "Authelia",
	issuer: "https://auth.example.com",
	clientId: "drillbox",
	clientSecret: "s3cret",
};

const variable = (name: string) => `\${${name}}`;

function parse(file?: unknown, env: Record<string, string | undefined> = {}) {
	return parseInstanceConfig({ file, env });
}

function errorOf(file?: unknown, env?: Record<string, string | undefined>) {
	try {
		parse(file, env);
	} catch (error) {
		expect(error).toBeInstanceOf(ConfigError);
		return (error as ConfigError).message;
	}
	throw new Error("expected a ConfigError");
}

describe("parseInstanceConfig", () => {
	it("uses the documented defaults", () => {
		expect(parse()).toEqual({
			auth: {
				password: { enabled: true, signUp: true, minLength: 8 },
				signUp: { enabled: true, allowedEmailDomains: [] },
				requireEmailVerification: false,
				sessionDays: 7,
				sso: [],
			},
			trustedProxies: [],
			account: { allowDeletion: true },
			mcp: { enabled: true, dynamicClientRegistration: false },
		});
	});

	it("reads every setting from the environment", () => {
		const config = parse(undefined, {
			DRILLBOX_PASSWORD_LOGIN: "true",
			DRILLBOX_PASSWORD_SIGNUP: "false",
			DRILLBOX_PASSWORD_MIN_LENGTH: "12",
			DRILLBOX_SIGNUP: "false",
			DRILLBOX_ALLOWED_EMAIL_DOMAINS: "Example.com, @example.org,",
			DRILLBOX_REQUIRE_EMAIL_VERIFICATION: "1",
			DRILLBOX_SESSION_DAYS: "30",
			DRILLBOX_SSO_ID: "authelia",
			DRILLBOX_SSO_NAME: "Authelia",
			DRILLBOX_SSO_ISSUER: "https://auth.example.com",
			DRILLBOX_SSO_CLIENT_ID: "drillbox",
			DRILLBOX_SSO_CLIENT_SECRET: "s3cret",
			DRILLBOX_SSO_SIGNUP: "no",
			DRILLBOX_ADMIN_NAME: "Ada",
			DRILLBOX_ADMIN_EMAIL: "ada@example.com",
			DRILLBOX_ADMIN_PASSWORD: "correct horse battery",
			DRILLBOX_ACCOUNT_DELETION: "off",
			SMTP_HOST: "mail.example.com",
			SMTP_PORT: "2465",
			SMTP_SECURE: "true",
			SMTP_USER: "mailer",
			SMTP_PASSWORD: "mail-pass",
			SMTP_FROM: "drillbox@example.com",
			DRILLBOX_MCP: "false",
			DRILLBOX_MCP_DYNAMIC_REGISTRATION: "true",
			DRILLBOX_TRUSTED_PROXIES: "10.0.0.2",
			ASSISTANT_BASE_URL: "http://ollama:11434/v1",
			ASSISTANT_API_KEY: "key",
			ASSISTANT_MODEL: "qwen3",
		});
		expect(config).toEqual({
			auth: {
				password: { enabled: true, signUp: false, minLength: 12 },
				signUp: {
					enabled: false,
					allowedEmailDomains: ["example.com", "example.org"],
				},
				requireEmailVerification: true,
				sessionDays: 30,
				sso: [
					{
						...provider,
						scopes: ["openid", "profile", "email"],
						signUp: false,
					},
				],
				admin: {
					name: "Ada",
					email: "ada@example.com",
					password: "correct horse battery",
				},
			},
			account: { allowDeletion: false },
			smtp: {
				host: "mail.example.com",
				port: 2465,
				secure: true,
				user: "mailer",
				password: "mail-pass",
				from: "drillbox@example.com",
			},
			mcp: { enabled: false, dynamicClientRegistration: true },
			trustedProxies: ["10.0.0.2"],
			assistant: {
				baseUrl: "http://ollama:11434/v1",
				apiKey: "key",
				model: "qwen3",
			},
		});
	});

	it("prefers the environment over the file, and the file over defaults", () => {
		const config = parse(
			{ auth: { sessionDays: 14, password: { minLength: 10 } } },
			{ DRILLBOX_SESSION_DAYS: "3" },
		);
		expect(config.auth.sessionDays).toBe(3);
		expect(config.auth.password.minLength).toBe(10);
	});

	it("treats an empty variable as unset", () => {
		const config = parse(undefined, {
			DRILLBOX_SIGNUP: "",
			SMTP_HOST: "",
			DRILLBOX_SSO_ISSUER: "",
		});
		expect(config.auth.signUp.enabled).toBe(true);
		expect(config.smtp).toBeUndefined();
		expect(config.auth.sso).toEqual([]);
	});

	it("treats an empty section of the file as absent", () => {
		expect(parse({ smtp: null, auth: null }).smtp).toBeUndefined();
	});

	it("expands variables in file strings", () => {
		const config = parse(
			{
				auth: {
					sso: [{ ...provider, clientSecret: variable("SSO_SECRET") }],
				},
				smtp: { ...smtp, port: variable("MAIL_PORT") },
			},
			{ SSO_SECRET: "from-env", MAIL_PORT: "2525" },
		);
		expect(config.auth.sso[0]?.clientSecret).toBe("from-env");
		expect(config.smtp?.port).toBe(2525);
	});

	it("uses TLS from the start on port 465 only, unless told otherwise", () => {
		const secure = (extra: object) =>
			parse({ smtp: { ...smtp, ...extra } }).smtp?.secure;
		expect(secure({})).toBe(false);
		expect(secure({ port: 465 })).toBe(true);
		expect(secure({ port: 465, secure: false })).toBe(false);
	});

	it("names the key whose variable is missing", () => {
		const message = errorOf({
			auth: { sso: [{ ...provider, clientSecret: variable("SSO_SECRET") }] },
		});
		expect(message).toContain("auth.sso.0.clientSecret");
		expect(message).toContain("SSO_SECRET");
	});

	it("names the key and the variable of an invalid value", () => {
		expect(errorOf({ auth: { sessionDays: 0 } })).toContain("auth.sessionDays");
		expect(errorOf({}, { DRILLBOX_SIGNUP: "maybe" })).toMatch(
			/auth\.signUp\.enabled.*DRILLBOX_SIGNUP/,
		);
	});

	it("rejects a domain list without domains instead of allowing any", () => {
		expect(errorOf({}, { DRILLBOX_ALLOWED_EMAIL_DOMAINS: " , " })).toMatch(
			/auth\.signUp\.allowedEmailDomains.*DRILLBOX_ALLOWED_EMAIL_DOMAINS/,
		);
	});

	it("lower-cases the admin email", () => {
		const admin = { email: "Ada@Example.com", password: "long enough" };
		expect(parse({ auth: { admin } }).auth.admin?.email).toBe(
			"ada@example.com",
		);
	});

	it("rejects unknown keys and files that are not a mapping", () => {
		expect(errorOf({ auth: { pasword: {} } })).toContain("pasword");
		expect(errorOf(["auth"])).toContain("mapping");
	});

	it("rejects an instance nobody can sign in to", () => {
		expect(errorOf({ auth: { password: { enabled: false } } })).toContain(
			"auth.password.enabled",
		);
	});

	it("accepts SSO as the only way to sign in", () => {
		const config = parse({
			auth: { password: { enabled: false }, sso: [provider] },
		});
		expect(config.auth.password.enabled).toBe(false);
	});

	it("requires SMTP for email verification", () => {
		const auth = { requireEmailVerification: true };
		expect(errorOf({ auth })).toContain("auth.requireEmailVerification");
		expect(parse({ auth, smtp }).auth.requireEmailVerification).toBe(true);
	});

	it("requires password login and a long enough password for the admin", () => {
		const admin = { name: "Ada", email: "ada@example.com", password: "short" };
		expect(errorOf({ auth: { admin } })).toContain("auth.admin.password");
		expect(
			errorOf({
				auth: {
					admin: { ...admin, password: "long enough" },
					password: { enabled: false },
					sso: [provider],
				},
			}),
		).toContain("auth.admin");
	});

	it("rejects duplicate and reserved provider ids", () => {
		expect(errorOf({ auth: { sso: [provider, provider] } })).toContain(
			"auth.sso",
		);
		expect(
			errorOf({ auth: { sso: [{ ...provider, id: "credential" }] } }),
		).toContain("auth.sso.0.id");
	});

	describe("SSO from the environment", () => {
		const env = {
			DRILLBOX_SSO_ISSUER: "https://auth.example.com",
			DRILLBOX_SSO_CLIENT_ID: "drillbox",
			DRILLBOX_SSO_CLIENT_SECRET: "s3cret",
		};

		it("needs only an issuer and client credentials", () => {
			expect(parse(undefined, env).auth.sso).toMatchObject([
				{ id: "sso", name: "SSO", signUp: true },
			]);
		});

		it("names the key of a missing credential", () => {
			expect(
				errorOf(undefined, { ...env, DRILLBOX_SSO_CLIENT_SECRET: undefined }),
			).toContain("auth.sso.0.clientSecret");
		});

		it("joins the providers of the file, overriding one with the same id", () => {
			const file = { auth: { sso: [provider] } };
			expect(
				parse(file, { ...env, DRILLBOX_SSO_ID: "other" }).auth.sso.map(
					({ id }) => id,
				),
			).toEqual(["authelia", "other"]);
			expect(
				parse(file, { DRILLBOX_SSO_ID: "authelia", DRILLBOX_SSO_NAME: "Home" })
					.auth.sso,
			).toMatchObject([{ ...provider, name: "Home" }]);
		});

		it("applies to the only provider of the file when no id is given", () => {
			const file = { auth: { sso: [provider] } };
			expect(
				parse(file, { DRILLBOX_SSO_SIGNUP: "false", DRILLBOX_SSO_NAME: "Home" })
					.auth.sso,
			).toMatchObject([{ ...provider, name: "Home", signUp: false }]);
		});

		it("needs an id when the file has several providers", () => {
			const file = {
				auth: { sso: [provider, { ...provider, id: "other" }] },
			};
			const message = errorOf(file, { DRILLBOX_SSO_SIGNUP: "false" });
			expect(message).toContain("DRILLBOX_SSO_SIGNUP");
			expect(message).toContain("DRILLBOX_SSO_ID");
		});

		it("adds no provider when the file borrows the issuer", () => {
			const borrowing = {
				...provider,
				issuer: variable("DRILLBOX_SSO_ISSUER"),
				clientId: variable("DRILLBOX_SSO_CLIENT_ID"),
				clientSecret: variable("DRILLBOX_SSO_CLIENT_SECRET"),
				signUp: false,
			};
			const expected = { ...provider, signUp: false };
			expect(parse({ auth: { sso: [borrowing] } }, env).auth.sso).toMatchObject(
				[expected],
			);
			const other = { ...provider, id: "other", issuer: "https://other.test" };
			expect(
				parse({ auth: { sso: [borrowing, other] } }, env).auth.sso,
			).toMatchObject([expected, other]);
		});

		it("lets a file provider borrow the variables", () => {
			const sso = [
				{ ...provider, clientSecret: variable("DRILLBOX_SSO_CLIENT_SECRET") },
			];
			expect(
				parse({ auth: { sso } }, { DRILLBOX_SSO_CLIENT_SECRET: "s3cret" }).auth
					.sso,
			).toMatchObject([provider]);
		});
	});
});

describe("publicInstanceConfig", () => {
	it("exposes what the views need and no secrets", () => {
		const config = parse({
			auth: { sso: [provider] },
			smtp: { ...smtp, password: "mail-pass" },
			assistant: { baseUrl: "http://ollama/v1", model: "m", apiKey: "k" },
		});
		expect(publicInstanceConfig(config)).toEqual({
			passwordLogin: true,
			passwordSignUp: true,
			ssoProviders: [{ id: "authelia", name: "Authelia" }],
			email: true,
			requireEmailVerification: false,
			accountDeletion: true,
			mcp: true,
			appSignIn: false,
			assistant: true,
			minPasswordLength: 8,
		});
	});

	it.each([
		{ password: { signUp: false } },
		{ signUp: { enabled: false } },
		{ password: { enabled: false }, sso: [provider] },
	])("hides password sign-up when %j", (auth) => {
		expect(publicInstanceConfig(parse({ auth })).passwordSignUp).toBe(false);
	});
});

describe("canCreateAccount", () => {
	const password = { email: "ada@example.com" };
	const sso = { email: "ada@example.com", ssoProviderId: "authelia" };

	it("allows both methods by default", () => {
		const config = parse({ auth: { sso: [provider] } });
		expect(canCreateAccount(config, password)).toBe(true);
		expect(canCreateAccount(config, sso)).toBe(true);
	});

	it("blocks every method when sign-up is off", () => {
		const config = parse({
			auth: { signUp: { enabled: false }, sso: [provider] },
		});
		expect(canCreateAccount(config, password)).toBe(false);
		expect(canCreateAccount(config, sso)).toBe(false);
	});

	it("applies the switch of each method", () => {
		const config = parse({
			auth: {
				password: { signUp: false },
				sso: [provider, { ...provider, id: "closed", signUp: false }],
			},
		});
		expect(canCreateAccount(config, password)).toBe(false);
		expect(canCreateAccount(config, sso)).toBe(true);
		expect(canCreateAccount(config, { ...sso, ssoProviderId: "closed" })).toBe(
			false,
		);
		expect(canCreateAccount(config, { ...sso, ssoProviderId: "unknown" })).toBe(
			false,
		);
	});

	it("matches the whole email domain, ignoring case, for both methods", () => {
		const config = parse({
			auth: {
				signUp: { allowedEmailDomains: ["example.com"] },
				sso: [provider],
			},
		});
		expect(canCreateAccount(config, { email: "ada@EXAMPLE.com" })).toBe(true);
		for (const email of [
			"ada@evil-example.com",
			"ada@sub.example.com",
			"ada@example.com@evil.com",
			"example.com",
		]) {
			expect(canCreateAccount(config, { ...sso, email })).toBe(false);
			expect(canCreateAccount(config, { email })).toBe(false);
		}
	});

	it("needs the provider to have verified an email held to the domain list", () => {
		const auth = {
			signUp: { allowedEmailDomains: ["example.com"] },
			sso: [provider],
		};
		const config = parse({ auth });
		expect(canCreateAccount(config, sso)).toBe(false);
		expect(canCreateAccount(config, { ...sso, emailVerified: false })).toBe(
			false,
		);
		expect(canCreateAccount(config, { ...sso, emailVerified: true })).toBe(
			true,
		);
		const open = parse({ auth: { sso: [provider] } });
		expect(canCreateAccount(open, { ...sso, emailVerified: false })).toBe(true);
	});
});

describe("isEmailDomainAllowed", () => {
	it("allows any domain without a list, and only listed ones with it", () => {
		const signUp = { allowedEmailDomains: ["example.com"] };
		expect(isEmailDomainAllowed(parse({}), "ada@other.test")).toBe(true);
		const listed = parse({ auth: { signUp } });
		expect(isEmailDomainAllowed(listed, "ada@Example.com")).toBe(true);
		expect(isEmailDomainAllowed(listed, "ada@other.test")).toBe(false);
	});
});

describe("isUsableSignInMethod", () => {
	it("counts a password only while password login is on", () => {
		const off = { password: { enabled: false }, sso: [provider] };
		expect(isUsableSignInMethod(parse({}), "credential")).toBe(true);
		expect(isUsableSignInMethod(parse({ auth: off }), "credential")).toBe(
			false,
		);
	});

	it("counts a provider only while it is configured", () => {
		const config = parse({ auth: { sso: [provider] } });
		expect(isUsableSignInMethod(config, "authelia")).toBe(true);
		expect(isUsableSignInMethod(config, "removed")).toBe(false);
	});
});

describe("configWarnings", () => {
	const signUp = { allowedEmailDomains: ["example.com"] };

	it("warns that an unverified password sign-up can claim any address", () => {
		expect(configWarnings(parse({ auth: { signUp } }))).toEqual([
			expect.stringContaining("auth.signUp.allowedEmailDomains"),
		]);
	});

	it.each([
		["no domain list", {}],
		[
			"verified emails",
			{ auth: { signUp, requireEmailVerification: true }, smtp },
		],
		["no password sign-up", { auth: { signUp, password: { signUp: false } } }],
	])("stays quiet with %s", (_case, file) => {
		expect(configWarnings(parse(file))).toEqual([]);
	});
});

describe("trustedProxies", () => {
	it("takes addresses and ranges, from the file or a comma list", () => {
		const list = ["192.168.1.2", "172.18.0.0/16", "fd00::/8"];
		expect(parse({}).trustedProxies).toEqual([]);
		expect(parse({ trustedProxies: list }).trustedProxies).toEqual(list);
		expect(
			parse({}, { DRILLBOX_TRUSTED_PROXIES: list.join(", ") }).trustedProxies,
		).toEqual(list);
	});

	it.each(["proxy.local", "10.0.0.0/33"])("rejects %s", (entry) => {
		expect(() => parse({ trustedProxies: [entry] })).toThrow("trustedProxies");
	});
});

describe("mcpResource", () => {
	const config = (file: unknown = {}) => parseInstanceConfig({ file, env: {} });

	it.each([
		["https://drillbox.example.com", "https://drillbox.example.com/mcp"],
		["http://localhost:3001/", "http://localhost:3001/mcp"],
		["http://127.0.0.1:3001", "http://127.0.0.1:3001/mcp"],
		["http://192.168.1.20:3001", null],
	])("for %s is %s", (origin, resource) => {
		expect(mcpResource(config(), origin)).toBe(resource);
	});

	it("is null with MCP off", () => {
		const off = config({ mcp: { enabled: false } });
		expect(mcpResource(off, "https://drillbox.example.com")).toBeNull();
	});
});

describe("a setting of the wrong shape", () => {
	const id = { DRILLBOX_SSO_CLIENT_ID: "drillbox" };

	it.each([
		["auth", { auth: "on" }],
		["auth.sso", { auth: { sso: "authelia" } }],
		["auth.sso.0", { auth: { sso: ["authelia"] } }],
	])("reports %s, not the variable that would go inside it", (path, file) => {
		expect(errorOf(file, id)).toContain(`- ${path}:`);
	});

	it("leaves a parent that is not a mapping alone", () => {
		const env = { DRILLBOX_SMTP_HOST: "mail.example.com" };

		expect(errorOf({ smtp: "mail" }, env)).toContain("- smtp:");
	});
});
