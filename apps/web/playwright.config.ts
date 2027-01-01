import { defineConfig, devices } from "@playwright/test";

const databaseUrl =
	process.env.TEST_DATABASE_URL ??
	"postgresql://postgres:password@localhost:5432/drillbox_test";

export default defineConfig({
	testDir: "./e2e",
	forbidOnly: !!process.env.CI,
	retries: process.env.CI ? 2 : 0,
	reporter: process.env.CI ? "github" : "list",
	use: { baseURL: "http://localhost:3101", trace: "on-first-retry" },
	projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
	// Never reuses a running server: that one would be on the development database.
	webServer: [
		{
			command:
				"pnpm --filter @drillbox/db exec drizzle-kit push --force && pnpm --filter server dev",
			url: "http://localhost:3000",
			reuseExistingServer: false,
			env: {
				BETTER_AUTH_SECRET: "e2e-test-secret-that-is-not-used-anywhere",
				BETTER_AUTH_URL: "http://localhost:3000",
				CORS_ORIGIN: "http://localhost:3101",
				DATABASE_URL: databaseUrl,
			},
		},
		{
			command: "pnpm run dev --port 3101 --strictPort",
			url: "http://localhost:3101",
			reuseExistingServer: false,
			env: { VITE_SERVER_URL: "http://localhost:3000" },
		},
	],
});
