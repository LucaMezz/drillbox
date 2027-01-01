import { readFileSync } from "node:fs";
import {
	type InstanceConfig,
	parseInstanceConfig,
} from "@drillbox/core/config";
import { ConfigError } from "@drillbox/core/errors";
import { parse } from "yaml";

/** Reads the file named by `DRILLBOX_CONFIG_FILE`, if any, and the environment. */
export function loadInstanceConfig(
	env: Record<string, string | undefined>,
): InstanceConfig {
	const path = env.DRILLBOX_CONFIG_FILE;
	return parseInstanceConfig({ file: path ? readYaml(path) : undefined, env });
}

function readYaml(path: string): unknown {
	try {
		return parse(readFileSync(path, "utf8"));
	} catch (error) {
		const reason = error instanceof Error ? error.message : String(error);
		throw new ConfigError(`Could not read ${path}: ${reason}`);
	}
}
