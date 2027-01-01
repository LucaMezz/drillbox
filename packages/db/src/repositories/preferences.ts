import type {
	Preferences,
	PreferencesRepository,
} from "@drillbox/core/preferences";
import { eq } from "drizzle-orm";

import type { Database } from "../index";
import { userPreferences } from "../schema";

export class DrizzlePreferencesRepository implements PreferencesRepository {
	constructor(private readonly db: Database) {}

	async find(userId: string): Promise<Preferences | null> {
		const [row] = await this.db
			.select({ preferences: userPreferences.preferences })
			.from(userPreferences)
			.where(eq(userPreferences.userId, userId));
		return row?.preferences ?? null;
	}

	async save(userId: string, preferences: Preferences): Promise<void> {
		await this.db
			.insert(userPreferences)
			.values({ userId, preferences })
			.onConflictDoUpdate({
				target: userPreferences.userId,
				set: { preferences },
			});
	}
}
