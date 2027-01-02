import { and, desc, eq } from "drizzle-orm";

import type { Database } from "../index";
import { apikey } from "../schema";

/** Better Auth lists and deletes keys only for a session, and tools have none. */
export class DrizzleAccessKeyRepository {
	constructor(private readonly db: Database) {}

	listByUser(userId: string) {
		return this.db
			.select()
			.from(apikey)
			.where(eq(apikey.referenceId, userId))
			.orderBy(desc(apikey.createdAt));
	}

	/** Returns false when the user has no such key. */
	async delete(userId: string, id: string): Promise<boolean> {
		const deleted = await this.db
			.delete(apikey)
			.where(and(eq(apikey.id, id), eq(apikey.referenceId, userId)))
			.returning({ id: apikey.id });
		return deleted.length > 0;
	}
}
