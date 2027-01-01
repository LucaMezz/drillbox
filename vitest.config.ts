import { fileURLToPath } from "node:url";
import { configDefaults, defineConfig } from "vitest/config";

const webSrc = fileURLToPath(new URL("./apps/web/src", import.meta.url));

export default defineConfig({
	test: {
		coverage: {
			include: ["apps/{server,web}/src/**", "packages/{api,auth,db}/src/**"],
			exclude: [
				"**/*.test.{ts,tsx}",
				"**/env.ts",
				"**/routeTree.gen.ts",
				"**/*.css",
				"packages/db/src/schema/**",
			],
			reporter: ["text-summary", "lcov"],
			reportsDirectory: "coverage/unit",
		},
		projects: [
			{
				test: {
					name: "unit",
					include: ["{apps,packages}/*/src/**/*.test.{ts,tsx}"],
					exclude: [...configDefaults.exclude, "**/*.integration.test.ts"],
				},
				resolve: { alias: { "@": webSrc } },
			},
		],
	},
});
