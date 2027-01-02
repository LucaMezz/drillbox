import type { Assistant } from "@drillbox/core/assistant";
import { call } from "@orpc/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { Context } from "../context";
import { createTestServices } from "../testing/services";
import { appRouter } from "./index";

let services: Context["services"];

beforeEach(() => {
	services = createTestServices();
});

function as(userId: string | null): { context: Context } {
	const session = userId === null ? null : { user: { id: userId } };
	return { context: { session, services } as Context };
}

const ada = "user-1";
const eve = "user-2";
const readKey = { name: "Laptop", permissions: { profile: ["read" as const] } };

describe("instance.config", () => {
	it("is public", async () => {
		expect(await call(appRouter.instance.config, undefined, as(null))).toEqual(
			services.instance,
		);
	});
});

describe("protected procedures", () => {
	const unauthorized = { code: "UNAUTHORIZED" };

	it("reject a request without a session", async () => {
		const { accessKeys, assistant, preferences } = appRouter;
		for (const attempt of [
			call(preferences.get, undefined, as(null)),
			call(preferences.update, { theme: "light" }, as(null)),
			call(accessKeys.list, undefined, as(null)),
			call(accessKeys.create, readKey, as(null)),
			call(accessKeys.revoke, { id: "key-1" }, as(null)),
			call(
				assistant.chat,
				{ messages: [{ role: "user", content: "Hi" }], approved: [] },
				as(null),
			),
			call(assistant.tools, undefined, as(null)),
		]) {
			await expect(attempt).rejects.toMatchObject(unauthorized);
		}
	});
});

describe("preferences", () => {
	it("updates the current user's preferences only", async () => {
		const updated = await call(
			appRouter.preferences.update,
			{ editor: { fontSize: 18 } },
			as(ada),
		);
		expect(updated.editor).toMatchObject({ fontSize: 18, tabSize: 4 });
		expect(await call(appRouter.preferences.get, undefined, as(ada))).toEqual(
			updated,
		);
		const other = await call(appRouter.preferences.get, undefined, as(eve));
		expect(other.editor.fontSize).toBe(14);
	});

	it("rejects an invalid value", async () => {
		await expect(
			call(appRouter.preferences.update, { editor: { fontSize: 99 } }, as(ada)),
		).rejects.toMatchObject({ code: "BAD_REQUEST" });
	});
});

describe("accessKeys", () => {
	it("returns the token on creation and never the hash", async () => {
		const created = await call(appRouter.accessKeys.create, readKey, as(ada));
		expect(created.token).toMatch(/^dbx_/);
		const listed = await call(appRouter.accessKeys.list, undefined, as(ada));
		expect(listed).toEqual([created.key]);
		expect(JSON.stringify([created, listed])).not.toContain("hash");
		expect(JSON.stringify(listed)).not.toContain(created.token);
	});

	it("strips undeclared fields a service might return", async () => {
		vi.spyOn(services.accessKeys, "list").mockResolvedValue([
			{
				id: "key-1",
				...readKey,
				prefix: "dbx_12345678",
				createdAt: new Date(),
				lastUsedAt: null,
				expiresAt: null,
				hash: "secret",
			} as never,
		]);
		const listed = await call(appRouter.accessKeys.list, undefined, as(ada));
		expect(listed[0]).not.toHaveProperty("hash");
	});

	it("creates no key when MCP is off, and still revokes old ones", async () => {
		const { key } = await call(appRouter.accessKeys.create, readKey, as(ada));
		services.instance = { ...services.instance, mcp: false };

		await expect(
			call(appRouter.accessKeys.create, readKey, as(ada)),
		).rejects.toMatchObject({ code: "FORBIDDEN" });
		expect(
			await call(appRouter.accessKeys.list, undefined, as(ada)),
		).toHaveLength(1);
		await call(appRouter.accessKeys.revoke, { id: key.id }, as(ada));
		expect(await call(appRouter.accessKeys.list, undefined, as(ada))).toEqual(
			[],
		);
	});

	it("does not show or revoke another user's key", async () => {
		const { key } = await call(appRouter.accessKeys.create, readKey, as(ada));
		expect(await call(appRouter.accessKeys.list, undefined, as(eve))).toEqual(
			[],
		);
		await expect(
			call(appRouter.accessKeys.revoke, { id: key.id }, as(eve)),
		).rejects.toMatchObject({ code: "NOT_FOUND" });
		expect(
			await call(appRouter.accessKeys.revoke, { id: key.id }, as(ada)),
		).toEqual({ id: key.id });
		expect(await call(appRouter.accessKeys.list, undefined, as(ada))).toEqual(
			[],
		);
	});
});

describe("assistant.chat", () => {
	const input = {
		messages: [{ role: "user" as const, content: "Hi" }],
		approved: ["call-1"],
	};
	const reply = {
		messages: [{ role: "assistant" as const, content: "Hello" }],
		pending: [{ id: "call-2", name: "update_preferences", input: {} }],
	};
	const chat = vi.fn<Assistant["chat"]>();

	beforeEach(() => {
		chat.mockReset().mockResolvedValue(reply);
	});

	it("is forbidden when the instance has no assistant", async () => {
		await expect(
			call(appRouter.assistant.chat, input, as(ada)),
		).rejects.toMatchObject({ code: "FORBIDDEN" });
	});

	it("is forbidden when the user switched it off", async () => {
		services = createTestServices({ assistant: { chat } });
		await services.preferences.update(ada, { assistant: { enabled: false } });
		await expect(
			call(appRouter.assistant.chat, input, as(ada)),
		).rejects.toMatchObject({ code: "FORBIDDEN" });
		expect(chat).not.toHaveBeenCalled();
	});

	it("passes the conversation on for the current user", async () => {
		services = createTestServices({ assistant: { chat } });
		expect(await call(appRouter.assistant.chat, input, as(ada))).toEqual(reply);
		expect(chat).toHaveBeenCalledWith({
			userId: ada,
			...input,
			declined: [],
		});
	});
});

describe("assistant.tools", () => {
	const permissions = async (userId: string) => {
		const tools = await call(appRouter.assistant.tools, undefined, as(userId));
		return Object.fromEntries(
			tools.map(({ name, permission }) => [name, permission]),
		);
	};

	it("describes every tool, also without an assistant", async () => {
		const tools = await call(appRouter.assistant.tools, undefined, as(ada));

		expect(tools).toContainEqual({
			name: "update_preferences",
			description: expect.stringContaining("preferences"),
			access: "write",
			permission: "confirm",
		});
		expect(tools.map(({ name }) => name)).toContain("get_profile");
	});

	it("gives the current user's permissions, tools that are off included", async () => {
		await services.preferences.update(ada, {
			assistant: { tools: { get_profile: "off", update_preferences: "allow" } },
		});

		expect(await permissions(ada)).toMatchObject({
			get_profile: "off",
			get_preferences: "allow",
			update_preferences: "allow",
		});
		expect(await permissions(eve)).toMatchObject({ get_profile: "allow" });
	});
});
