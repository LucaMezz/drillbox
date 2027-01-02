import { readFileSync } from "node:fs";
import {
	type InstanceConfig,
	parseInstanceConfig,
} from "@drillbox/core/config";
import { ConfigError } from "@drillbox/core/errors";
import { parse, YAMLParseError } from "yaml";

/** Reads the file named by `DRILLBOX_CONFIG_FILE`, if any, and the environment. */
export function loadInstanceConfig(
	env: Record<string, string | undefined>,
): InstanceConfig {
	const path = env.DRILLBOX_CONFIG_FILE;
	return parseInstanceConfig({ file: path ? readYaml(path) : undefined, env });
}

function readYaml(path: string): unknown {
	let text: string;
	try {
		text = readFileSync(path, "utf8");
	} catch (error) {
		const reason = error instanceof Error ? error.message : String(error);
		throw new ConfigError(`Could not read ${path}: ${reason}`);
	}
	try {
		return parse(text, { logLevel: "error" });
	} catch (error) {
		// The parser's own message quotes the file, which can hold secrets.
		const position = error instanceof YAMLParseError && error.linePos?.[0];
		const where = position
			? ` at line ${position.line}, column ${position.col}`
			: "";
		throw new ConfigError(`${path} is not valid YAML${where}`);
	}
}
