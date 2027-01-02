import { createDb } from "@drillbox/db";
import { migrateDatabase } from "@drillbox/db/migrate";
import pg from "pg";

import { migrationsFolder } from "../migrations";
import { testDatabaseUrl } from "./database-url";

// Recreates a separate test database, so a run never touches development data
// and always goes through the migrations.
export default async function setup() {
	const url = new URL(testDatabaseUrl);
	const name = url.pathname.slice(1);
	if (!name.endsWith("_test")) {
		throw new Error(
			`Refusing to recreate "${name}": use a name ending in _test`,
		);
	}
	const client = new pg.Client({
		connectionString: new URL("/postgres", url).href,
	});
	await client.connect();
	await client.query(`drop database if exists "${name}" with (force)`);
	await client.query(`create database "${name}"`);
	await client.end();

	const db = createDb({ DATABASE_URL: testDatabaseUrl });
	await migrateDatabase(db, migrationsFolder);
	await db.$client.end();
}
