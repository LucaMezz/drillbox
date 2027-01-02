import { createSign, generateKeyPairSync } from "node:crypto";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";

export type OidcProfile = {
	sub: string;
	name: string;
	email: string;
	email_verified: boolean;
};

const clientId = "drillbox";

/** A minimal OpenID Connect provider that signs in whoever `profile` says. */
export async function startOidcProvider() {
	const { privateKey, publicKey } = generateKeyPairSync("rsa", {
		modulusLength: 2048,
	});
	const state = {
		profile: undefined as OidcProfile | undefined,
		nonce: undefined as string | undefined,
	};

	function idToken() {
		const now = Math.floor(Date.now() / 1000);
		const claims = {
			...state.profile,
			iss: issuer,
			aud: clientId,
			iat: now,
			exp: now + 300,
			nonce: state.nonce,
		};
		const unsigned = [{ alg: "RS256", kid: "test", typ: "JWT" }, claims]
			.map((part) => Buffer.from(JSON.stringify(part)).toString("base64url"))
			.join(".");
		const signature = createSign("RSA-SHA256")
			.update(unsigned)
			.sign(privateKey, "base64url");
		return `${unsigned}.${signature}`;
	}

	const responses: Record<string, () => unknown> = {
		"/.well-known/openid-configuration": () => ({
			issuer,
			authorization_endpoint: `${issuer}/authorize`,
			token_endpoint: `${issuer}/token`,
			userinfo_endpoint: `${issuer}/userinfo`,
			jwks_uri: `${issuer}/jwks`,
			id_token_signing_alg_values_supported: ["RS256"],
		}),
		"/jwks": () => ({
			keys: [
				{
					...publicKey.export({ format: "jwk" }),
					kid: "test",
					alg: "RS256",
					use: "sig",
				},
			],
		}),
		"/token": () => ({
			access_token: "access-token",
			token_type: "Bearer",
			expires_in: 300,
			id_token: idToken(),
		}),
		"/userinfo": () => state.profile,
	};
	const server = createServer((req, res) => {
		const body = responses[req.url ?? ""]?.();
		res.writeHead(body ? 200 : 404, { "content-type": "application/json" });
		res.end(JSON.stringify(body ?? {}));
	}).listen(0);
	await new Promise((resolve) => server.once("listening", resolve));
	const issuer = `http://localhost:${(server.address() as AddressInfo).port}`;

	return {
		/** An entry for `auth.sso` in the configuration. */
		config: (overrides: Record<string, unknown> = {}) => ({
			id: "home",
			name: "Home",
			issuer,
			clientId,
			clientSecret: "client-secret",
			...overrides,
		}),
		/** Stands in for the person signing in at the provider. */
		approve(profile: OidcProfile, authorizationUrl: URL) {
			state.profile = profile;
			state.nonce = authorizationUrl.searchParams.get("nonce") ?? undefined;
		},
		close: () => server.close(),
	};
}

export type OidcProvider = Awaited<ReturnType<typeof startOidcProvider>>;
