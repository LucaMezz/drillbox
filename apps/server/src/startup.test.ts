import { describe, expect, it, vi } from "vitest";

import type { Services } from "./services";
import { prepareDatabase } from "./startup";

vi.mock("@drillbox/db/migrate", () => ({ migrateDatabase: vi.fn() }));

describe("prepareDatabase with password login off", () => {
	it("does not warn when every account has a configured provider", async () => {
		const idsWithoutProvider = vi.fn(async () => []);
		const services = {
			config: {
				auth: { password: { enabled: false }, sso: [{ id: "authelia" }] },
			},
			users: { idsWithoutProvider },
		} as unknown as Services;

		expect(await prepareDatabase(services)).toEqual([]);
		expect(idsWithoutProvider).toHaveBeenCalledWith(["authelia"]);
	});
});
