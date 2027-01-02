import { configWarnings } from "@drillbox/core/config";
import { ConfigError } from "@drillbox/core/errors";

import { createApp } from "./app";
import { prepareDatabase } from "./startup";

async function start() {
	// Imported here so that a configuration mistake is reported below.
	const { services } = await import("./instance");

	warn(configWarnings(services.config));
	warn(await prepareDatabase(services));

	createApp(services).listen(3000, () => {
		console.log("Server is running on http://localhost:3000");
	});
}

function warn(warnings: string[]) {
	for (const warning of warnings) console.warn(`Warning: ${warning}`);
}

start().catch((error) => {
	console.error(error instanceof ConfigError ? error.message : error);
	process.exit(1);
});
