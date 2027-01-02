import type { Preferences } from "@drillbox/core/preferences";
import { jsonb, pgTable, text } from "drizzle-orm/pg-core";

import { user } from "./auth";

const userId = () =>
	text("user_id").references(() => user.id, { onDelete: "cascade" });

export const userPreferences = pgTable("user_preferences", {
	userId: userId().primaryKey(),
	preferences: jsonb("preferences").$type<Preferences>().notNull(),
});
