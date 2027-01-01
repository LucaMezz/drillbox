import { createHmac } from "node:crypto";
import { ensureAdmin } from "@drillbox/auth/admin";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import {
	type OidcProfile,
	type OidcProvider,
	startOidcProvider,
} from "./testing/oidc-provider";
import {
	newEmail,
	password,
	startServer,
	type TestServer,
} from "./testing/server";

const smtp = { host: "mail.example.com", from: "drillbox@example.com" };

let provider: OidcProvider;
beforeAll(async () => {
	provider = await startOidcProvider();
});
afterAll(() => provider.close());

const running: TestServer[] = [];
async function start(file?: Record<string, unknown>) {
	const server = await startServer(file);
	running.push(server);
	return server;
}
afterEach(async () => {
	await Promise.all(running.splice(0).map((server) => server.close()));
});

function profile(overrides: Partial<OidcProfile> = {}): OidcProfile {
	const email = overrides.email ?? newEmail();
	return {
		sub: email,
		name: "Grace",
		email,
		email_verified: true,
		...overrides,
	};
}

describe("password switches", () => {
	it("auth.password.enabled: false refuses every password endpoint", async () => {
		const email = newEmail();
		await (await start()).client().signUp(email);
		const server = await start({
			auth: { password: { enabled: false }, sso: [provider.config()] },
			smtp,
		});

		expect((await server.client().signIn(email)).ok).toBe(false);
		expect((await server.client().signUp(newEmail())).ok).toBe(false);
		const reset = await server
			.client()
			.post("/api/auth/request-password-reset", { email });
		expect(reset.ok).toBe(false);
		expect(server.mailsTo(email)).toEqual([]);
		const change = await server.client().post("/api/auth/change-password", {
			currentPassword: password,
			newPassword: "another-horse",
		});
		expect(change.status).toBe(404);
	});

	it("auth.password.signUp: false refuses sign-up but not sign-in", async () => {
		const email = newEmail();
		await (await start()).client().signUp(email);
		const server = await start({ auth: { password: { signUp: false } } });

		expect((await server.client().signUp(newEmail())).status).toBe(400);
		expect((await server.client().signIn(email)).status).toBe(200);
	});

	it("auth.password.minLength refuses a shorter password", async () => {
		const server = await start({
			auth: { password: { minLength: password.length + 1 } },
		});
		expect((await server.client().signUp(newEmail())).status).toBe(400);
	});
});

describe("sign-up switches", () => {
	it("auth.signUp.enabled: false refuses password and SSO sign-up", async () => {
		const server = await start({
			auth: { signUp: { enabled: false }, sso: [provider.config()] },
		});
		expect((await server.client().signUp(newEmail())).status).toBe(400);

		const client = server.client();
		const location = await client.signInWithSso(provider, profile());

		expect(location).toContain("/failed?error=");
		expect(await client.user()).toBeNull();
	});

	it("auth.signUp.allowedEmailDomains applies to password and SSO", async () => {
		const server = await start({
			auth: {
				signUp: { allowedEmailDomains: ["corp.test"] },
				sso: [provider.config()],
			},
		});

		expect((await server.client().signUp(newEmail())).status).toBe(403);
		expect((await server.client().signUp(newEmail("corp.test"))).status).toBe(
			200,
		);
		const outsider = server.client();
		await outsider.signInWithSso(provider, profile());
		expect(await outsider.user()).toBeNull();
		const insider = server.client();
		await insider.signInWithSso(
			provider,
			profile({ email: newEmail("corp.test") }),
		);
		expect(await insider.user()).not.toBeNull();
	});

	it("auth.sso[].signUp: false admits existing accounts only", async () => {
		const existing = profile();
		const open = await start({ auth: { sso: [provider.config()] } });
		await open.client().signInWithSso(provider, existing);
		const server = await start({
			auth: { sso: [provider.config({ signUp: false })] },
		});

		const stranger = server.client();
		await stranger.signInWithSso(provider, profile());
		expect(await stranger.user()).toBeNull();
		const known = server.client();
		await known.signInWithSso(provider, existing);
		expect(await known.user()).toMatchObject({ email: existing.email });
	});
});

describe("SSO", () => {
	it("signs a new user in", async () => {
		const server = await start({ auth: { sso: [provider.config()] } });
		const client = server.client();
		const person = profile();

		const location = await client.signInWithSso(provider, person);

		expect(location).toMatch(/\/done$/);
		expect(await client.user()).toMatchObject({
			email: person.email,
			name: "Grace",
			emailVerified: true,
		});
	});

	it("links a verified account only if the provider verified the email", async () => {
		const admin = { email: newEmail(), password };
		const server = await start({ auth: { admin, sso: [provider.config()] } });
		await ensureAdmin(server.services, {
			...admin,
			name: "Admin",
		});

		const impostor = server.client();
		await impostor.signInWithSso(
			provider,
			profile({ email: admin.email, sub: "impostor", email_verified: false }),
		);
		expect(await impostor.user()).toBeNull();

		const owner = server.client();
		await owner.signInWithSso(provider, profile({ email: admin.email }));
		expect(await owner.user()).toMatchObject({ name: "Admin" });
	});

	it("does not take over an account whose email was never verified", async () => {
		const server = await start({ auth: { sso: [provider.config()] } });
		const email = newEmail();
		const squatter = server.client();
		await squatter.signUp(email);

		const client = server.client();
		await client.signInWithSso(provider, profile({ email }));
		expect(await client.user()).toBeNull();

		// The signed-in owner can still link it from the settings.
		await squatter.linkSso(provider, profile({ email }));
		const accounts = await squatter.request("/api/auth/list-accounts");
		expect(await accounts.json()).toHaveLength(2);
	});
});

describe("email", () => {
	it("auth.requireEmailVerification blocks sign-in until the link is opened", async () => {
		const server = await start({
			auth: { requireEmailVerification: true },
			smtp,
		});
		const email = newEmail();
		await server.client().signUp(email);
		expect((await server.client().signIn(email)).status).toBe(403);

		await server.client().open(server.linkMailedTo(email));

		expect((await server.client().signIn(email)).status).toBe(200);
	});

	it("auth.requireEmailVerification applies to SSO", async () => {
		const server = await start({
			auth: { requireEmailVerification: true, sso: [provider.config()] },
			smtp,
		});
		const client = server.client();
		await client.signInWithSso(provider, profile({ email_verified: false }));
		expect(await client.user()).toBeNull();
	});

	it("resets a password and ends the other sessions", async () => {
		const server = await start({ smtp });
		const email = newEmail();
		const signedIn = server.client();
		await signedIn.signUp(email);
		await server.client().post("/api/auth/request-password-reset", {
			email,
			redirectTo: "/reset-password",
		});

		const opened = await server.client().open(server.linkMailedTo(email));
		const page = new URL(opened.headers.get("location") ?? "");
		const reset = await server.client().post("/api/auth/reset-password", {
			newPassword: "another-horse",
			token: page.searchParams.get("token"),
		});

		expect(reset.status).toBe(200);
		expect((await server.client().signIn(email)).status).toBe(401);
		expect((await server.client().signIn(email, "another-horse")).status).toBe(
			200,
		);
		expect(await signedIn.user()).toBeNull();
	});

	it("changes the email once the new address is confirmed", async () => {
		const server = await start({ smtp });
		const client = server.client();
		const before = newEmail();
		const after = newEmail();
		await client.signUp(before);

		await client.post("/api/auth/change-email", { newEmail: after });
		expect(await client.user()).toMatchObject({ email: before });
		await client.open(server.linkMailedTo(after));

		expect(await client.user()).toMatchObject({ email: after });
	});

	it("without smtp, refuses password reset and email change", async () => {
		const server = await start();
		const client = server.client();
		const email = newEmail();
		await client.signUp(email);

		const reset = await client.post("/api/auth/request-password-reset", {
			email,
		});
		const change = await client.post("/api/auth/change-email", {
			newEmail: newEmail(),
		});

		expect(reset.status).toBe(400);
		expect(change.status).toBe(400);
	});
});

describe("account.allowDeletion", () => {
	it("deletes the account when on", async () => {
		const server = await start();
		const client = server.client();
		const email = newEmail();
		await client.signUp(email);

		expect(
			(await client.post("/api/auth/delete-user", { password })).status,
		).toBe(200);
		expect((await server.client().signIn(email)).status).toBe(401);
	});

	it("refuses when off", async () => {
		const server = await start({ account: { allowDeletion: false } });
		const client = server.client();
		const email = newEmail();
		await client.signUp(email);

		expect(
			(await client.post("/api/auth/delete-user", { password })).status,
		).toBe(404);
		expect((await server.client().signIn(email)).status).toBe(200);
	});
});

describe("sessions", () => {
	it("last for auth.sessionDays", async () => {
		const server = await start({ auth: { sessionDays: 3 } });
		const response = await server.client().signUp(newEmail());
		const cookie = response.headers
			.getSetCookie()
			.find((value) => value.includes("session_token"));
		expect(cookie).toMatch(new RegExp(`max-age=${3 * 24 * 60 * 60}`, "i"));
	});
});

describe("auth.admin", () => {
	it("is created once, even with sign-up off", async () => {
		const admin = { name: "Root", email: newEmail(), password };
		const server = await start({
			auth: { admin, signUp: { enabled: false } },
		});

		await ensureAdmin(server.services, admin);
		await ensureAdmin(server.services, {
			...admin,
			password: "changed-in-config",
		});

		const client = server.client();
		expect((await client.signIn(admin.email)).status).toBe(200);
		expect(await client.user()).toMatchObject({
			name: "Root",
			emailVerified: true,
		});
	});
});

describe("two-factor", () => {
	it("asks for a code at the next sign-in", async () => {
		const server = await start();
		const client = server.client();
		const email = newEmail();
		await client.signUp(email);
		const enabled = await client.post("/api/auth/two-factor/enable", {
			password,
		});
		const { totpURI, backupCodes } = (await enabled.json()) as {
			totpURI: string;
			backupCodes: string[];
		};
		const secret = new URL(totpURI).searchParams.get("secret") ?? "";
		const verified = await client.post("/api/auth/two-factor/verify-totp", {
			code: totp(secret),
		});
		expect(verified.status).toBe(200);

		const next = server.client();
		const challenge = await next.signIn(email);
		expect(await challenge.json()).toMatchObject({ twoFactorRedirect: true });
		expect(await next.user()).toBeNull();
		await next.post("/api/auth/two-factor/verify-backup-code", {
			code: backupCodes[0],
		});

		expect(await next.user()).toMatchObject({ email, twoFactorEnabled: true });
	});
});

function totp(base32: string) {
	const bits = [...base32.replace(/=+$/, "")]
		.map((char) =>
			"ABCDEFGHIJKLMNOPQRSTUVWXYZ234567"
				.indexOf(char)
				.toString(2)
				.padStart(5, "0"),
		)
		.join("");
	const key = Buffer.from(
		(bits.match(/.{8}/g) ?? []).map((byte) => Number.parseInt(byte, 2)),
	);
	const counter = Buffer.alloc(8);
	counter.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30_000)));
	const digest = createHmac("sha1", key).update(counter).digest();
	const offset = (digest.at(-1) ?? 0) & 15;
	const number = (digest.readUInt32BE(offset) & 0x7fffffff) % 1_000_000;
	return String(number).padStart(6, "0");
}
