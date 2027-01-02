import type { Session } from "@drillbox/auth";
import type { AccessKeys } from "@drillbox/core/access-keys";
import type { Assistant } from "@drillbox/core/assistant";
import type { PublicInstanceConfig } from "@drillbox/core/config";
import type { PreferencesService } from "@drillbox/core/preferences";
import type { ToolRegistry } from "@drillbox/core/tools";

export type Context = {
	session: Session | null;
	services: {
		instance: PublicInstanceConfig;
		preferences: PreferencesService;
		accessKeys: AccessKeys;
		tools: ToolRegistry;
		/** Null when the instance has no assistant configured. */
		assistant: Assistant | null;
	};
};
