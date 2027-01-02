import { requireMcpAuth } from "@better-auth/mcp";
import type { Auth } from "@drillbox/auth";
import { keyAccess } from "@drillbox/auth/access";
import type { AppTokens, ConnectedApps } from "@drillbox/core/connected-apps";
import { NotFoundError } from "@drillbox/core/errors";
import type { DrizzleConnectedAppRepository } from "@drillbox/db/repositories/connected-apps";

/** Apps connected through OAuth, as Better Auth keeps their consents. */
export class BetterAuthConnectedApps implements ConnectedApps, AppTokens {
	constructor(
		private readonly auth: Auth,
		private readonly repository: DrizzleConnectedAppRepository,
		private readonly resource: string,
	) {}

	async list(headers: Headers) {
		const consents = await this.auth.api.getOAuthConsents({ headers });
		return Promise.all(
			consents.map(async ({ clientId, scopes, createdAt }) => {
				const client = await this.auth.api.getOAuthClientPublic({
					query: { client_id: clientId },
					headers,
				});
				return {
					clientId,
					name: client.client_name ?? clientId,
					scopes,
					connectedAt: new Date(createdAt),
				};
			}),
		);
	}

	async disconnect(headers: Headers, clientId: string) {
		const consents = await this.auth.api.getOAuthConsents({ headers });
		const consent = consents.find((item) => item.clientId === clientId);
		if (!consent?.userId) throw new NotFoundError("Connected app not found");
		await this.auth.api.deleteOAuthConsent({
			headers,
			body: { id: consent.id },
		});
		await this.repository.deleteTokens(consent.userId, clientId);
	}

	async verify(headers: Headers) {
		let claims: Record<string, unknown> | undefined;
		const guard = requireMcpAuth(
			this.auth,
			async (_request, verified) => {
				claims = verified;
				return new Response(null, { status: 204 });
			},
			{ resource: this.resource },
		);
		const response = await guard(
			new Request(this.resource, { method: "POST", headers }),
		);
		const { sub, azp, scope } = claims ?? {};
		// A token outlives a disconnection, so the consent is asked for each time.
		if (
			typeof sub !== "string" ||
			typeof azp !== "string" ||
			!(await this.repository.isConnected(sub, azp))
		) {
			const challenge = response.headers.get("www-authenticate");
			return {
				status: 401,
				headers: { "www-authenticate": challenge ?? "Bearer" },
			};
		}
		const permissions: Record<string, string[]> = {};
		for (const item of String(scope ?? "").split(" ")) {
			const [name = "", action] = item.split(":");
			if (action) permissions[name] = [...(permissions[name] ?? []), action];
		}
		return { userId: sub, allows: keyAccess(permissions) };
	}
}
