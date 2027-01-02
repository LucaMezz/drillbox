import type { UserDirectory } from "@drillbox/core/tools";
import { eq } from "drizzle-orm";

import type { Database } from "../index";
import { user } from "../schema";

export class DrizzleUserDirectory implements UserDirectory {
	constructor(private readonly db: Database) {}

	async find(userId: string) {
		const [found] = await this.db
			.select({ id: user.id, name: user.name, email: user.email })
			.from(user)
			.where(eq(user.id, userId));
		return found ?? null;
	}
}
