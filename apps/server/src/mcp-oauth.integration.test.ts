import { createHash, randomBytes } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { newEmail, startServer, type TestServer } from "./testing/server";

const resource = "http://localhost:3001/mcp";
const redirectUri = "http://127.0.0.1:9999/callback";

let server: TestServer;

beforeAll(async () => {
	server = await startServer({ mcp: { dynamicClientRegistration: true } });
});
afterAll(() => server.close());

async function signedUp() {
	const client = server.client();
	await client.signUp(newEmail());
	return client;
}
type Client = Awaited<ReturnType<typeof signedUp>>;

async function register() {
	const response = await server.client().post("/api/auth/oauth2/register", {
		client_name: "Test app",
		redirect_uris: [redirectUri],
		token_endpoint_auth_method: "none",
		application_type: "native",
	});
	return ((await response.json()) as { client_id: string }).client_id;
}

/** What an app does: send the user to approve, then swap the code for tokens. */
async function connect(user: Client, scope: string) {
	const clientId = await register();
	const verifier = randomBytes(32).toString("base64url");
	const query = new URLSearchParams({
		response_type: "code",
		client_id: clientId,
		redirect_uri: redirectUri,
		scope,
		resource,
		state: "state",
		code_challenge: createHash("sha256").update(verifier).digest("base64url"),
		code_challenge_method: "S256",
	});
	const authorize = await user.request(`/api/auth/oauth2/authorize?${query}`);
	// A script is told where to go; a browser is redirected there.
	const consentPage = new URL(
		((await authorize.json()) as { url: string }).url,
	);
	const consent = await user.post("/api/auth/oauth2/consent", {
		accept: true,
		oauth_query: consentPage.search.slice(1),
	});
	const { url } = (await consent.json()) as { url: string };
	const token = await fetch(new URL("/api/auth/oauth2/token", server.url), {
		method: "POST",
		body: new URLSearchParams({
			grant_type: "authorization_code",
			client_id: clientId,
			code: new URL(url).searchParams.get("code") ?? "",
			redirect_uri: redirectUri,
			code_verifier: verifier,
			resource,
		}),
	});
	const tokens = (await token.json()) as {
		access_token: string;
		refresh_token?: string;
	};
	return {
		clientId,
		consentPage,
		token: tokens.access_token,
		refreshToken: tokens.refresh_token ?? "",
	};
}

function mcp(token?: string) {
	return fetch(new URL("/mcp", server.url), {
		method: "POST",
		headers: {
			"content-type": "application/json",
			accept: "application/json, text/event-stream",
			...(token && { authorization: `Bearer ${token}` }),
		},
		body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" }),
	});
}

async function toolNames(token: string) {
	const body = (await (await mcp(token)).json()) as {
		result: { tools: { name: string }[] };
	};
	return body.result.tools.map(({ name }) => name).sort();
}

describe("MCP with OAuth", () => {
	it("tells an app without a token where to sign in", async () => {
		const response = await mcp();

		expect(response.status).toBe(401);
		const challenge = response.headers.get("www-authenticate") ?? "";
		const metadataUrl = /resource_metadata="([^"]+)"/.exec(challenge)?.[1];
		const { pathname } = new URL(metadataUrl ?? "");
		const metadata = await fetch(new URL(pathname, server.url));
		expect(await metadata.json()).toMatchObject({ resource });
	});

	it("publishes the metadata of the authorization server", async () => {
		const response = await fetch(
			new URL("/.well-known/oauth-authorization-server/api/auth", server.url),
		);

		expect(await response.json()).toMatchObject({
			client_id_metadata_document_supported: true,
			code_challenge_methods_supported: ["S256"],
		});
	});

	it("offers the tools the user approved", async () => {
		const user = await signedUp();

		const { consentPage, token } = await connect(
			user,
			"profile:read preferences:read",
		);

		expect(consentPage.origin + consentPage.pathname).toBe(
			"http://localhost:3001/consent",
		);
		expect(await toolNames(token)).toEqual(["get_preferences", "get_profile"]);
	});

	it("stops at once when the user disconnects the app", async () => {
		const user = await signedUp();
		const { clientId, token } = await connect(user, "profile:read");
		const listed = await user.request("/api-reference/connectedApps/list", {
			method: "POST",
			body: "{}",
		});
		expect(await listed.json()).toEqual([
			expect.objectContaining({ clientId, name: "Test app" }),
		]);

		await user.post("/api-reference/connectedApps/disconnect", { clientId });

		expect((await mcp(token)).status).toBe(401);
	});

	it("cannot be renewed by an app the user disconnected", async () => {
		const user = await signedUp();
		const { clientId, refreshToken } = await connect(
			user,
			"profile:read offline_access",
		);
		const renew = () =>
			fetch(new URL("/api/auth/oauth2/token", server.url), {
				method: "POST",
				body: new URLSearchParams({
					grant_type: "refresh_token",
					client_id: clientId,
					refresh_token: refreshToken,
					resource,
				}),
			});
		expect(refreshToken).not.toBe("");

		await user.post("/api-reference/connectedApps/disconnect", { clientId });

		expect((await renew()).ok).toBe(false);
	});

	it("does not let users manage OAuth clients", async () => {
		const user = await signedUp();

		const created = await user.post("/api/auth/oauth2/create-client", {
			redirect_uris: [redirectUri],
		});

		expect(created.status).toBe(404);
	});

	it("registers no unknown app unless the instance allows it", async () => {
		const strict = await startServer();
		const response = await strict.client().post("/api/auth/oauth2/register", {
			redirect_uris: [redirectUri],
			token_endpoint_auth_method: "none",
		});
		await strict.close();

		expect(response.ok).toBe(false);
	});
});
