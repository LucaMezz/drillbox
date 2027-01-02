import { ensureAdmin } from "@drillbox/auth/admin";
import { migrateDatabase } from "@drillbox/db/migrate";

import { migrationsFolder } from "./migrations";
import type { Services } from "./services";

/** Brings the database up to date, and returns warnings about the accounts in it. */
export async function prepareDatabase(services: Services): Promise<string[]> {
	const { config, db, users } = services;
	const { admin, password, sso } = config.auth;
	const warnings: string[] = [];

	await migrateDatabase(db, migrationsFolder);
	if (admin && (await ensureAdmin(services, admin)) === "taken") {
		warnings.push(
			"the auth.admin email belongs to an account with an unverified email or without a password. Someone else may have made it, so it was left unchanged.",
		);
	}
	if (!password.enabled) {
		const unlinked = await users.idsWithoutProvider(sso.map(({ id }) => id));
		if (unlinked.length > 0) {
			warnings.push(
				`password login is off, and ${unlinked.length} account(s) have no configured SSO provider linked. Those with an unverified email cannot sign in. To let them in, set auth.password.enabled to true until they have linked a provider under Settings, Account.`,
			);
		}
	}
	return warnings;
}
