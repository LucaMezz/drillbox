import { execFileSync } from "node:child_process";
import pg from "pg";

import { testDatabaseUrl } from "./database-url";

// Creates a separate test database, so a run never touches development data.
export default async function setup() {
	const url = new URL(testDatabaseUrl);
	const name = url.pathname.slice(1);
	const client = new pg.Client({
		connectionString: new URL("/postgres", url).href,
	});
	await client.connect();
	const existing = await client.query(
		"select 1 from pg_database where datname = $1",
		[name],
	);
	if (existing.rowCount === 0) {
		await client.query(`create database "${name}"`);
	}
	await client.end();

	execFileSync(
		"pnpm",
		["--filter", "@drillbox/db", "exec", "drizzle-kit", "push", "--force"],
		{
			env: { ...process.env, DATABASE_URL: testDatabaseUrl },
			stdio: "inherit",
		},
	);
}
