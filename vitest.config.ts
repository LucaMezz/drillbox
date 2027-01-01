import { fileURLToPath } from "node:url";
import { configDefaults, defineConfig } from "vitest/config";

import { testDatabaseUrl } from "./apps/server/src/testing/database-url";

const webSrc = fileURLToPath(new URL("./apps/web/src", import.meta.url));

export default defineConfig({
	test: {
		coverage: {
			include: [
				"apps/{server,web}/src/**",
				"packages/{agent,api,auth,core,db,mcp}/src/**",
			],
			exclude: [
				"**/*.test.{ts,tsx}",
				"**/env.ts",
				"**/testing/**",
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
			{
				test: {
					name: "integration",
					include: ["apps/server/src/**/*.integration.test.ts"],
					globalSetup: ["./apps/server/src/testing/global-setup.ts"],
					env: {
						NODE_ENV: "test",
						BETTER_AUTH_SECRET: "integration-test-secret-not-used-anywhere",
						BETTER_AUTH_URL: "http://localhost:3000",
						CORS_ORIGIN: "http://localhost:3001",
						DATABASE_URL: testDatabaseUrl,
					},
				},
			},
		],
	},
});
