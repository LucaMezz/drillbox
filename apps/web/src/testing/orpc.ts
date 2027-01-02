import type { AppRouterClient } from "@drillbox/api/routers/index";
import { createTanstackQueryUtils } from "@orpc/tanstack-query";
import { vi } from "vitest";

export const preferences = {
	theme: "dark",
	editor: { fontSize: 14, tabSize: 4, keymap: "default", wordWrap: false },
	assistant: { enabled: true, hints: "guided", tools: {} },
};

export const accessKey = {
	id: "key-1",
	name: "Laptop",
	prefix: "dbx_abcd",
	permissions: { profile: ["read"] },
	createdAt: new Date("2027-01-01T12:00:00Z"),
	lastUsedAt: null,
	expiresAt: null,
};

export const tools = [
	{
		name: "get_profile",
		description: "Get the name and email of the signed-in user.",
		access: "read",
		permission: "allow",
	},
	{
		name: "update_preferences",
		description: "Change the user's preferences.",
		access: "write",
		permission: "confirm",
	},
];

/** The API, without a server: `vi.mock("@/utils/orpc", () => import(...))`. */
export const api = {
	privateData: vi.fn().mockResolvedValue({ message: "This is private" }),
	preferences: {
		get: vi.fn().mockResolvedValue(preferences),
		update: vi.fn().mockResolvedValue(preferences),
	},
	assistant: {
		tools: vi.fn().mockResolvedValue(tools),
		chat: vi.fn(),
	},
	connectedApps: {
		list: vi.fn().mockResolvedValue([]),
		disconnect: vi.fn().mockResolvedValue({ clientId: "app-1" }),
	},
	accessKeys: {
		list: vi.fn().mockResolvedValue([]),
		create: vi
			.fn()
			.mockResolvedValue({ key: accessKey, token: "dbx_secret-token" }),
		revoke: vi.fn().mockResolvedValue({ id: "key-1" }),
	},
};

export const orpc = createTanstackQueryUtils(api as unknown as AppRouterClient);
