import type { InstanceConfig } from "@drillbox/core/config";
import type { Database } from "@drillbox/db";
import { account, user } from "@drillbox/db/schema/auth";

import type { Auth } from "./index";

type Admin = NonNullable<InstanceConfig["auth"]["admin"]>;

/**
 * Creates the configured admin unless its email already has an account, and
 * returns whether it did. It writes the rows itself because Better Auth applies the sign-up rules, which
 * do not cover the admin, to every account it creates.
 */
export async function ensureAdmin(
	{ auth, db }: { auth: Auth; db: Database },
	{ name, email, password }: Admin,
): Promise<boolean> {
	const context = await auth.$context;
	const hash = await context.password.hash(password);
	const id = crypto.randomUUID();
	return db.transaction(async (tx) => {
		const created = await tx
			.insert(user)
			.values({ id, name, email: email.toLowerCase(), emailVerified: true })
			.onConflictDoNothing({ target: user.email })
			.returning({ id: user.id });
		if (created.length === 0) return false;
		await tx.insert(account).values({
			id: crypto.randomUUID(),
			userId: id,
			accountId: id,
			providerId: "credential",
			password: hash,
			updatedAt: new Date(),
		});
		return true;
	});
}
