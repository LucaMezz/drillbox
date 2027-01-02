import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";

import { prepareDatabase } from "./startup";
import { type OidcProvider, startOidcProvider } from "./testing/oidc-provider";
import {
	newEmail,
	password,
	startServer,
	type TestServer,
} from "./testing/server";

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

const isLockoutWarning = expect.stringContaining("auth.password.enabled");

describe("prepareDatabase", () => {
	it("warns when password login is off and an account has no SSO link", async () => {
		const open = await start({ auth: { sso: [provider.config()] } });
		await open.client().signUp(newEmail());
		const closed = await start({
			auth: { password: { enabled: false }, sso: [provider.config()] },
		});

		expect(await prepareDatabase(closed.services)).toEqual([isLockoutWarning]);
		expect(await prepareDatabase(open.services)).toEqual([]);
	});

	it("counts only accounts without a configured provider", async () => {
		const server = await start({ auth: { sso: [provider.config()] } });
		const unlinked = server.client();
		await unlinked.signUp(newEmail());
		const linked = server.client();
		const email = newEmail();
		await linked.signInWithSso(provider, {
			sub: email,
			name: "Grace",
			email,
			email_verified: true,
		});
		const { users } = server.services;
		const ids = await Promise.all(
			[unlinked, linked].map(async (client) => (await client.user())?.id),
		);

		const withoutHome = await users.idsWithoutProvider(["home"]);
		expect(ids.map((id) => withoutHome.includes(String(id)))).toEqual([
			true,
			false,
		]);
		const withoutOther = await users.idsWithoutProvider(["other"]);
		expect(ids.every((id) => withoutOther.includes(String(id)))).toBe(true);
	});

	it("warns about the admin's email only when someone else may hold it", async () => {
		const own = { name: "Root", email: newEmail(), password };
		const server = await start({ auth: { admin: own } });
		expect(await prepareDatabase(server.services)).toEqual([]);
		expect(await prepareDatabase(server.services)).toEqual([]);

		const email = newEmail();
		await server.client().signUp(email);
		const taken = await start({ auth: { admin: { ...own, email } } });
		expect(await prepareDatabase(taken.services)).toEqual([
			expect.stringContaining("auth.admin"),
		]);
	});
});
