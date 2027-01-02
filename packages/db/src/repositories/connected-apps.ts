import { and, eq } from "drizzle-orm";

import type { Database } from "../index";
import { oauthAccessToken, oauthConsent, oauthRefreshToken } from "../schema";

/** What Better Auth offers only to a signed-in browser, and more of it. */
export class DrizzleConnectedAppRepository {
	constructor(private readonly db: Database) {}

	async isConnected(userId: string, clientId: string): Promise<boolean> {
		const consents = await this.db
			.select({ id: oauthConsent.id })
			.from(oauthConsent)
			.where(
				and(
					eq(oauthConsent.userId, userId),
					eq(oauthConsent.clientId, clientId),
				),
			)
			.limit(1);
		return consents.length > 0;
	}

	/** So that a disconnected app cannot renew its way back in. */
	async deleteTokens(userId: string, clientId: string): Promise<void> {
		for (const table of [oauthAccessToken, oauthRefreshToken]) {
			await this.db
				.delete(table)
				.where(and(eq(table.userId, userId), eq(table.clientId, clientId)));
		}
	}
}
