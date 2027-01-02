import { ensureAdmin } from "@drillbox/auth/admin";
import { configWarnings } from "@drillbox/core/config";
import { ConfigError } from "@drillbox/core/errors";
import { migrateDatabase } from "@drillbox/db/migrate";

import { createApp } from "./app";
import { migrationsFolder } from "./migrations";

async function start() {
	// Imported here so that a configuration mistake is reported below.
	const { services } = await import("./instance");
	const { admin } = services.config.auth;

	for (const warning of configWarnings(services.config)) {
		console.warn(`Warning: ${warning}`);
	}
	await migrateDatabase(services.db, migrationsFolder);
	if (admin && !(await ensureAdmin(services, admin))) {
		console.warn(
			"Warning: the auth.admin email already has an account, which was left unchanged, password included.",
		);
	}

	createApp(services).listen(3000, () => {
		console.log("Server is running on http://localhost:3000");
	});
}

start().catch((error) => {
	console.error(error instanceof ConfigError ? error.message : error);
	process.exit(1);
});
