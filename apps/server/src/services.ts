import { Agent, OpenAiCompatibleProvider } from "@drillbox/agent";
import type { Context as ApiContext } from "@drillbox/api/context";
import { createAuth } from "@drillbox/auth";
import {
	type InstanceConfig,
	mcpResource,
	publicInstanceConfig,
} from "@drillbox/core/config";
import type { Mailer } from "@drillbox/core/mail";
import { PreferencesService } from "@drillbox/core/preferences";
import { accountTools, docsTools, ToolRegistry } from "@drillbox/core/tools";
import { createDb } from "@drillbox/db";
import { DrizzleAccessKeyRepository } from "@drillbox/db/repositories/access-keys";
import { DrizzleConnectedAppRepository } from "@drillbox/db/repositories/connected-apps";
import { DrizzlePreferencesRepository } from "@drillbox/db/repositories/preferences";
import { DrizzleUserDirectory } from "@drillbox/db/repositories/users";

import { BetterAuthAccessKeys } from "./access-keys";
import { BetterAuthConnectedApps } from "./connected-apps";
import { docsPages } from "./docs";

export type ServicesOptions = {
	config: InstanceConfig;
	databaseUrl: string;
	secret: string;
	/** The origin people open in the browser. */
	publicUrl: string;
	/** The origin of the web app, where that differs, as in development. */
	webOrigin: string;
	/** Absent when the instance has no SMTP server. */
	mailer?: Mailer | undefined;
};

/** Wires the packages together. Nothing else constructs a service. */
export function createServices({
	config,
	databaseUrl,
	secret,
	publicUrl,
	webOrigin,
	mailer,
}: ServicesOptions) {
	const db = createDb({ DATABASE_URL: databaseUrl });
	const trustedOrigins = [publicUrl, webOrigin].map(
		(url) => new URL(url).origin,
	);
	const auth = createAuth({
		config,
		database: db,
		mailer,
		secret,
		publicUrl,
		trustedOrigins,
		webOrigin,
	});
	const preferences = new PreferencesService(
		new DrizzlePreferencesRepository(db),
	);
	const accessKeys = new BetterAuthAccessKeys(
		auth,
		new DrizzleAccessKeyRepository(db),
	);
	const resource = mcpResource(config, webOrigin);
	const connectedApps = resource
		? new BetterAuthConnectedApps(
				auth,
				new DrizzleConnectedAppRepository(db),
				resource,
			)
		: null;
	const users = new DrizzleUserDirectory(db);
	const tools = new ToolRegistry([
		...accountTools({ users, preferences, accessKeys }),
		...docsTools(docsPages()),
	]);
	const api: ApiContext["services"] = {
		instance: publicInstanceConfig(config, webOrigin),
		preferences,
		accessKeys,
		connectedApps,
		tools,
		assistant: config.assistant
			? new Agent(
					new OpenAiCompatibleProvider(config.assistant),
					tools,
					preferences,
				)
			: null,
	};
	const appTokens = connectedApps ?? undefined;
	return { config, db, users, auth, api, appTokens, webOrigin, trustedOrigins };
}

export type Services = ReturnType<typeof createServices>;
