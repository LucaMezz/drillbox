import type {
	AccessKeyRecord,
	AccessKeyRepository,
} from "@drillbox/core/access-keys";
import { and, desc, eq } from "drizzle-orm";

import type { Database } from "../index";
import { accessKey } from "../schema";

export class DrizzleAccessKeyRepository implements AccessKeyRepository {
	constructor(private readonly db: Database) {}

	async insert(record: AccessKeyRecord): Promise<void> {
		await this.db.insert(accessKey).values(record);
	}

	listByUser(userId: string): Promise<AccessKeyRecord[]> {
		return this.db
			.select()
			.from(accessKey)
			.where(eq(accessKey.userId, userId))
			.orderBy(desc(accessKey.createdAt));
	}

	async delete(userId: string, id: string): Promise<boolean> {
		const deleted = await this.db
			.delete(accessKey)
			.where(and(eq(accessKey.id, id), eq(accessKey.userId, userId)))
			.returning({ id: accessKey.id });
		return deleted.length > 0;
	}

	async findByHash(hash: string): Promise<AccessKeyRecord | null> {
		const [record] = await this.db
			.select()
			.from(accessKey)
			.where(eq(accessKey.hash, hash));
		return record ?? null;
	}

	async touch(id: string, at: Date): Promise<void> {
		await this.db
			.update(accessKey)
			.set({ lastUsedAt: at })
			.where(eq(accessKey.id, id));
	}
}
