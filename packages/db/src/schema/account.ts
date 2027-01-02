import type { Scope } from "@drillbox/core/access-keys";
import type { Preferences } from "@drillbox/core/preferences";
import { index, jsonb, pgTable, text, timestamp } from "drizzle-orm/pg-core";

import { user } from "./auth";

const userId = () =>
	text("user_id").references(() => user.id, { onDelete: "cascade" });
const time = (name: string) => timestamp(name, { withTimezone: true });

export const userPreferences = pgTable("user_preferences", {
	userId: userId().primaryKey(),
	preferences: jsonb("preferences").$type<Preferences>().notNull(),
});

export const accessKey = pgTable(
	"access_key",
	{
		id: text("id").primaryKey(),
		userId: userId().notNull(),
		name: text("name").notNull(),
		prefix: text("prefix").notNull(),
		hash: text("hash").notNull().unique(),
		scopes: text("scopes").$type<Scope>().array().notNull(),
		createdAt: time("created_at").notNull(),
		lastUsedAt: time("last_used_at"),
		expiresAt: time("expires_at"),
	},
	(table) => [index("access_key_user_id_idx").on(table.userId)],
);
