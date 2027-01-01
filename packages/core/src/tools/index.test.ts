import { describe, expect, it } from "vitest";
import { z } from "zod";

import type { AccessKeyRecord } from "../access-keys";
import { AccessKeyService } from "../access-keys";
import {
	NotFoundError,
	ToolInputError,
	ToolNotAvailableError,
} from "../errors";
import { type Preferences, PreferencesService } from "../preferences";
import { accountTools, permissionFor, type Tool, ToolRegistry } from "./index";

const ctx = { userId: "user-1" };

function tool(name: string, access: Tool["access"]): Tool {
	return {
		name,
		description: name,
		access,
		inputSchema: z.object({ text: z.string().default("default") }),
		run: async (input, { userId }) => ({ input, userId }),
	};
}

const look = tool("look", "read");
const change = tool("change", "write");
const registry = new ToolRegistry([look, change]);

describe("permissionFor", () => {
	it("allows reading and confirms writing unless the user chose", () => {
		expect(permissionFor(look, undefined)).toBe("allow");
		expect(permissionFor(change, {})).toBe("confirm");
		expect(permissionFor(change, { change: "allow" })).toBe("allow");
		expect(permissionFor(look, { look: "off" })).toBe("off");
	});
});

describe("ToolRegistry", () => {
	it("rejects two tools with one name", () => {
		expect(() => new ToolRegistry([look, look])).toThrow("look");
	});

	it("lists tools within the scopes that are not off", () => {
		expect(registry.list()).toEqual([look, change]);
		expect(registry.list({ scopes: ["read"] })).toEqual([look]);
		expect(registry.list({ scopes: ["write"] })).toEqual([change]);
		expect(registry.list({ permissions: { look: "off" } })).toEqual([change]);
	});

	it("runs a tool with its parsed input", async () => {
		expect(await registry.run("look", {}, ctx)).toEqual({
			input: { text: "default" },
			userId: "user-1",
		});
	});

	it("runs a tool that needs confirmation, which is the caller's concern", async () => {
		const filter = { permissions: { change: "confirm" as const } };
		await expect(
			registry.run("change", {}, ctx, filter),
		).resolves.toBeDefined();
	});

	it("refuses unknown, out-of-scope and switched-off tools", async () => {
		for (const attempt of [
			registry.run("missing", {}, ctx),
			registry.run("change", {}, ctx, { scopes: ["read"] }),
			registry.run("look", {}, ctx, { permissions: { look: "off" } }),
		]) {
			await expect(attempt).rejects.toBeInstanceOf(ToolNotAvailableError);
		}
	});

	it("rejects invalid input, naming the field", async () => {
		const attempt = registry.run("look", { text: 1 }, ctx);
		await expect(attempt).rejects.toBeInstanceOf(ToolInputError);
		await expect(attempt).rejects.toThrow("text");
	});
});

describe("accountTools", () => {
	function setUp() {
		const stored = new Map<string, Preferences>();
		const keys: AccessKeyRecord[] = [];
		const preferences = new PreferencesService({
			find: async (userId) => stored.get(userId) ?? null,
			save: async (userId, value) => void stored.set(userId, value),
		});
		const accessKeys = new AccessKeyService({
			insert: async (record) => void keys.push(record),
			listByUser: async (userId) => keys.filter((k) => k.userId === userId),
			delete: async () => false,
			findByHash: async () => null,
			touch: async () => {},
		});
		const ada = { id: "user-1", name: "Ada", email: "ada@example.com" };
		const users = {
			find: async (userId: string) => (userId === ada.id ? ada : null),
		};
		return {
			ada,
			accessKeys,
			preferences,
			tools: new ToolRegistry(accountTools({ users, preferences, accessKeys })),
		};
	}

	it("offers only account tools, and one that writes", () => {
		const { tools } = setUp();
		expect(tools.list().map(({ name, access }) => [name, access])).toEqual([
			["get_profile", "read"],
			["get_preferences", "read"],
			["update_preferences", "write"],
			["list_access_keys", "read"],
		]);
	});

	it("reads the profile of the current user", async () => {
		const { ada, tools } = setUp();
		expect(await tools.run("get_profile", {}, ctx)).toEqual(ada);
		await expect(
			tools.run("get_profile", {}, { userId: "gone" }),
		).rejects.toBeInstanceOf(NotFoundError);
	});

	it("reads and updates preferences", async () => {
		const { tools, preferences } = setUp();
		await tools.run("update_preferences", { theme: "light" }, ctx);
		expect(await tools.run("get_preferences", {}, ctx)).toEqual(
			await preferences.get("user-1"),
		);
		expect((await preferences.get("user-1")).theme).toBe("light");
	});

	it("does not let a tool change tool permissions", async () => {
		const { tools, preferences } = setUp();
		const input = { assistant: { tools: { update_preferences: "allow" } } };
		await expect(
			tools.run("update_preferences", input, ctx),
		).rejects.toBeInstanceOf(ToolInputError);
		expect((await preferences.get("user-1")).assistant.tools).toEqual({});
	});

	it("lists access keys without hashes", async () => {
		const { tools, accessKeys } = setUp();
		await accessKeys.create("user-1", { name: "Laptop", scopes: ["read"] });
		const keys = await tools.run("list_access_keys", {}, ctx);
		expect(keys).toEqual(await accessKeys.list("user-1"));
		expect(JSON.stringify(keys)).not.toContain("hash");
	});
});
