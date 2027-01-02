import { beforeEach, describe, expect, it } from "vitest";

import {
	defaultPreferences,
	type Preferences,
	type PreferencesRepository,
	PreferencesService,
	preferencesPatchSchema,
	preferencesSchema,
} from "./index";

class InMemoryPreferences implements PreferencesRepository {
	readonly rows = new Map<string, Preferences>();
	async find(userId: string) {
		return this.rows.get(userId) ?? null;
	}
	async save(userId: string, preferences: Preferences) {
		this.rows.set(userId, preferences);
	}
}

let repository: InMemoryPreferences;
let service: PreferencesService;

beforeEach(() => {
	repository = new InMemoryPreferences();
	service = new PreferencesService(repository);
});

describe("PreferencesService", () => {
	it("returns the defaults for a new user", async () => {
		expect(await service.get("user-1")).toEqual({
			theme: "dark",
			editor: { fontSize: 14, tabSize: 4, keymap: "default", wordWrap: false },
			assistant: { enabled: true, hints: "guided", tools: {} },
		});
	});

	it("changes only the given fields", async () => {
		await service.update("user-1", { editor: { fontSize: 18 } });
		const updated = await service.update("user-1", { theme: "light" });
		expect(updated).toEqual({
			...defaultPreferences,
			theme: "light",
			editor: { ...defaultPreferences.editor, fontSize: 18 },
		});
		expect(await service.get("user-1")).toEqual(updated);
	});

	it("merges tool permissions one tool at a time", async () => {
		await service.update("user-1", { assistant: { tools: { a: "off" } } });
		const updated = await service.update("user-1", {
			assistant: { tools: { b: "allow" } },
		});
		expect(updated.assistant.tools).toEqual({ a: "off", b: "allow" });
	});

	it("ignores undefined fields", async () => {
		const updated = await service.update("user-1", {
			theme: undefined,
			editor: { tabSize: undefined },
		});
		expect(updated).toEqual(defaultPreferences);
	});

	it("keeps users apart", async () => {
		await service.update("user-1", { theme: "light" });
		expect((await service.get("user-2")).theme).toBe("dark");
	});

	it("fills in fields that older stored preferences lack", async () => {
		repository.rows.set("user-1", { theme: "light" } as Preferences);
		expect(await service.get("user-1")).toEqual({
			...defaultPreferences,
			theme: "light",
		});
	});
});

describe("preferences schemas", () => {
	it("accepts the defaults", () => {
		expect(preferencesSchema.parse(defaultPreferences)).toEqual(
			defaultPreferences,
		);
	});

	it("does not add defaults to a patch", () => {
		expect(preferencesPatchSchema.parse({ editor: {} })).toEqual({
			editor: {},
		});
	});

	it.each([
		{ editor: { fontSize: 9 } },
		{ editor: { fontSize: 25 } },
		{ editor: { tabSize: 3 } },
		{ theme: "blue" },
		{ assistant: { tools: { a: "maybe" } } },
		{ unknown: true },
		{ editor: { unknown: true } },
	])("rejects %j", (patch) => {
		expect(preferencesPatchSchema.safeParse(patch).success).toBe(false);
	});
});
