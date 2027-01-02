import type { Session } from "@drillbox/auth";
import type { AccessKeys } from "@drillbox/core/access-keys";
import type { Assistant } from "@drillbox/core/assistant";
import type { PublicInstanceConfig } from "@drillbox/core/config";
import type { ConnectedApps } from "@drillbox/core/connected-apps";
import type { PreferencesService } from "@drillbox/core/preferences";
import type { ToolRegistry } from "@drillbox/core/tools";

export type Context = {
	session: Session | null;
	/** The request's, for what Better Auth answers per session. */
	headers: Headers;
	services: {
		instance: PublicInstanceConfig;
		preferences: PreferencesService;
		accessKeys: AccessKeys;
		/** Null where apps can only use access keys. */
		connectedApps: ConnectedApps | null;
		tools: ToolRegistry;
		/** Null when the instance has no assistant configured. */
		assistant: Assistant | null;
	};
};
