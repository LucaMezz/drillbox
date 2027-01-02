import {
	parseInstanceConfig,
	publicInstanceConfig,
} from "@drillbox/core/config";
import {
	type Preferences,
	PreferencesService,
} from "@drillbox/core/preferences";
import { memoryAccessKeys } from "@drillbox/core/testing";
import { accountTools, ToolRegistry } from "@drillbox/core/tools";
import type { Context } from "../context";

/** Real services over in-memory repositories. */
export function createTestServices(
	overrides: Partial<Context["services"]> = {},
): Context["services"] {
	const preferences = new Map<string, Preferences>();
	const preferencesService = new PreferencesService({
		find: async (userId) => preferences.get(userId) ?? null,
		save: async (userId, value) => void preferences.set(userId, value),
	});
	const accessKeys = memoryAccessKeys();
	return {
		instance: publicInstanceConfig(parseInstanceConfig({ env: {} })),
		preferences: preferencesService,
		accessKeys,
		connectedApps: null,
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
