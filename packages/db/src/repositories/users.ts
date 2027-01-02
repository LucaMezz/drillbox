import type { UserDirectory } from "@drillbox/core/tools";
import { and, eq, inArray, notExists } from "drizzle-orm";

import type { Database } from "../index";
import { account, user } from "../schema";

export class DrizzleUserDirectory implements UserDirectory {
	constructor(private readonly db: Database) {}

	async find(userId: string) {
		const [found] = await this.db
			.select({ id: user.id, name: user.name, email: user.email })
			.from(user)
			.where(eq(user.id, userId));
		return found ?? null;
	}

	/** The users that none of these sign-in providers is linked to. */
	async idsWithoutProvider(providerIds: string[]): Promise<string[]> {
		const linked = this.db
			.select({ id: account.id })
			.from(account)
			.where(
				and(
					eq(account.userId, user.id),
					inArray(account.providerId, providerIds),
				),
			);
		const rows = await this.db
			.select({ id: user.id })
			.from(user)
			.where(notExists(linked));
		return rows.map(({ id }) => id);
	}
}
