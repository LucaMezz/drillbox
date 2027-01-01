import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { loadInstanceConfig } from "./config";

let folder: string;
beforeEach(() => {
	folder = mkdtempSync(join(tmpdir(), "drillbox-config-"));
});
afterEach(() => rmSync(folder, { recursive: true }));

function write(text: string) {
	const path = join(folder, "drillbox.yml");
	writeFileSync(path, text);
	return path;
}

describe("loadInstanceConfig", () => {
	it("needs no file", () => {
		expect(loadInstanceConfig({}).auth.password.enabled).toBe(true);
	});

	it("reads the file, with the environment on top", () => {
		const path = write(
			"auth:\n  sessionDays: 3\n  signUp:\n    enabled: false\n",
		);
		const { auth } = loadInstanceConfig({
			DRILLBOX_CONFIG_FILE: path,
			DRILLBOX_SESSION_DAYS: "5",
		});
		expect(auth).toMatchObject({ sessionDays: 5, signUp: { enabled: false } });
	});

	it("treats an empty file as no settings", () => {
		const path = write("# nothing here\n");
		expect(
			loadInstanceConfig({ DRILLBOX_CONFIG_FILE: path }).auth.sessionDays,
		).toBe(7);
	});

	it("matches the defaults that drillbox.example.yml documents", () => {
		const path = fileURLToPath(
			new URL("../../../drillbox.example.yml", import.meta.url),
		);
		expect(loadInstanceConfig({ DRILLBOX_CONFIG_FILE: path })).toEqual(
			loadInstanceConfig({}),
		);
	});

	it("names a missing file", () => {
		const path = join(folder, "missing.yml");
		expect(() => loadInstanceConfig({ DRILLBOX_CONFIG_FILE: path })).toThrow(
			path,
		);
	});

	it("names a file that is not valid YAML", () => {
		const path = write("auth: [");
		expect(() => loadInstanceConfig({ DRILLBOX_CONFIG_FILE: path })).toThrow(
			path,
		);
	});
});
