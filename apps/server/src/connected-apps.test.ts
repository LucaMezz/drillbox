import type { Auth } from "@drillbox/auth";
import type { DrizzleConnectedAppRepository } from "@drillbox/db/repositories/connected-apps";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { BetterAuthConnectedApps } from "./connected-apps";

/** The claims of a token that passed Better Auth's own checks. */
let claims: Record<string, unknown>;

vi.mock("@better-auth/mcp", () => ({
	requireMcpAuth:
		(
			_auth: unknown,
			handle: (request: Request, claims: unknown) => Promise<Response>,
		) =>
		(request: Request) =>
			handle(request, claims),
}));

const consent = {
	id: "n1",
	clientId: "c1",
	userId: undefined,
	scopes: ["profile:read"],
	createdAt: "2027-01-01T00:00:00Z",
};
const deleteOAuthConsent = vi.fn();
const isConnected = vi.fn(async () => true);
const apps = new BetterAuthConnectedApps(
	{
		api: {
			getOAuthConsents: async () => [consent],
			getOAuthClientPublic: async () => ({}),
			deleteOAuthConsent,
		},
	} as unknown as Auth,
	{ isConnected } as unknown as DrizzleConnectedAppRepository,
	"http://localhost:3001/mcp",
);

beforeEach(() => {
	vi.clearAllMocks();
	claims = { sub: "ada", azp: "c1" };
});

describe("BetterAuthConnectedApps", () => {
	it("calls an app by its id when it gave no name", async () => {
		const [app] = await apps.list(new Headers());

		expect(app?.name).toBe("c1");
	});

	it("does not disconnect a consent that no user gave", async () => {
		await expect(apps.disconnect(new Headers(), "c1")).rejects.toThrow(
			"Connected app not found",
		);
		expect(deleteOAuthConsent).not.toHaveBeenCalled();
	});

	it("grants nothing to a token without scopes", async () => {
		const identity = await apps.verify(new Headers());

		expect(identity).toMatchObject({ userId: "ada" });
		expect("allows" in identity && identity.allows?.("profile", "read")).toBe(
			false,
		);
	});

	it("gathers the actions of a resource, and skips other scopes", async () => {
		claims.scope = "openid preferences:read preferences:write";

		const identity = await apps.verify(new Headers());

		expect(
			"allows" in identity && identity.allows?.("preferences", "read"),
		).toBe(true);
		expect(
			"allows" in identity && identity.allows?.("preferences", "write"),
		).toBe(true);
	});

	it.each([
		["no user", { azp: "c1" }],
		["no app", { sub: "ada" }],
	])("refuses a token that names %s", async (_label, given) => {
		claims = given;

		expect(await apps.verify(new Headers())).toEqual({
			status: 401,
			headers: { "www-authenticate": "Bearer" },
		});
		expect(isConnected).not.toHaveBeenCalled();
	});
});
