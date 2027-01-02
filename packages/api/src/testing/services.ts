import {
	type AccessKeyRecord,
	AccessKeyService,
} from "@drillbox/core/access-keys";
import {
	parseInstanceConfig,
	publicInstanceConfig,
} from "@drillbox/core/config";
import {
	type Preferences,
	PreferencesService,
} from "@drillbox/core/preferences";
import { accountTools, ToolRegistry } from "@drillbox/core/tools";
import type { Context } from "../context";

/** Real services over in-memory repositories. */
export function createTestServices(
	overrides: Partial<Context["services"]> = {},
): Context["services"] {
	const preferences = new Map<string, Preferences>();
	const keys = new Map<string, AccessKeyRecord>();
	const preferencesService = new PreferencesService({
		find: async (userId) => preferences.get(userId) ?? null,
		save: async (userId, value) => void preferences.set(userId, value),
	});
	const accessKeys = new AccessKeyService({
		insert: async (record) => void keys.set(record.id, record),
		listByUser: async (userId) =>
			[...keys.values()].filter((key) => key.userId === userId),
		delete: async (userId, id) =>
			keys.get(id)?.userId === userId && keys.delete(id),
		findByHash: async (hash) =>
			[...keys.values()].find((key) => key.hash === hash) ?? null,
		touch: async () => {},
	});
	return {
		instance: publicInstanceConfig(parseInstanceConfig({ env: {} })),
		preferences: preferencesService,
		accessKeys,
		tools: new ToolRegistry(
			accountTools({
				users: { find: async () => null },
				preferences: preferencesService,
				accessKeys,
			}),
		),
		assistant: null,
		...overrides,
	};
}
