import { call } from "@orpc/server";
import { describe, expect, it } from "vitest";
import type { Context } from "../context";
import { generateApiSpec } from "../openapi";
import { createTestServices } from "../testing/services";
import { appRouter } from "./index";

const user = {
	id: "user-1",
	name: "Ada",
	email: "ada@example.com",
	emailVerified: false,
	image: null,
	createdAt: new Date("2027-01-01T00:00:00Z"),
	updatedAt: new Date("2027-01-01T00:00:00Z"),
};

function contextFor(session: unknown) {
	return { services: createTestServices(), session } as Context;
}

describe("healthCheck", () => {
	it("returns OK", async () => {
		const result = await call(appRouter.healthCheck, undefined, {
			context: contextFor(null),
		});
		expect(result).toBe("OK");
	});
});

describe("privateData", () => {
	it("rejects a request without a session", async () => {
		await expect(
			call(appRouter.privateData, undefined, { context: contextFor(null) }),
		).rejects.toMatchObject({ code: "UNAUTHORIZED" });
	});

	it("returns only the declared user fields", async () => {
		const result = await call(appRouter.privateData, undefined, {
			context: contextFor({ user: { ...user, passwordHash: "secret" } }),
		});
		expect(result).toEqual({ message: "This is private", user });
	});
});

describe("OpenAPI spec", () => {
	it("describes each response body", async () => {
		const spec = await generateApiSpec("http://localhost");
		for (const path of [
			"/healthCheck",
			"/privateData",
			"/instance/config",
			"/preferences/get",
			"/preferences/update",
			"/accessKeys/list",
			"/accessKeys/create",
			"/accessKeys/revoke",
			"/assistant/chat",
		]) {
			const item = spec.paths?.[path as keyof typeof spec.paths];
			expect(JSON.stringify(item)).toContain('"schema"');
		}
	});
});

describe("connected apps", () => {
	it("are refused where apps cannot sign in", async () => {
		await expect(
			call(appRouter.connectedApps.list, undefined, {
				context: contextFor({ user }),
			}),
		).rejects.toMatchObject({ code: "FORBIDDEN" });
	});
});
