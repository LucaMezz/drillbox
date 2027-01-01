import { ensureAdmin } from "@drillbox/auth/admin";
import { ConfigError } from "@drillbox/core/errors";
import { migrateDatabase } from "@drillbox/db/migrate";

import { createApp } from "./app";
import { migrationsFolder } from "./migrations";

async function start() {
	// Imported here so that a configuration mistake is reported below.
	const { services } = await import("./instance");
	const { admin } = services.config.auth;

	await migrateDatabase(services.db, migrationsFolder);
	if (admin) await ensureAdmin(services, admin);

	createApp(services).listen(3000, () => {
		console.log("Server is running on http://localhost:3000");
	});
}

start().catch((error) => {
	console.error(error instanceof ConfigError ? error.message : error);
	process.exit(1);
});
