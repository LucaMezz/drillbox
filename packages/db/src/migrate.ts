import { migrate } from "drizzle-orm/node-postgres/migrator";

import type { Database } from "./index";

/** Applies the migrations in `folder` that the database does not have yet. */
export async function migrateDatabase(db: Database, folder: string) {
	await migrate(db, { migrationsFolder: folder });
}
