import type { InstanceConfig } from "@drillbox/core/config";
import type { Database } from "@drillbox/db";
import { account, user } from "@drillbox/db/schema/auth";
import { and, eq } from "drizzle-orm";

import type { Auth } from "./index";

type Admin = NonNullable<InstanceConfig["auth"]["admin"]>;

/**
 * Creates the configured admin unless its email already has an account. That one
 * is "present" if it could be the admin, and "taken" if its owner never proved
 * to have the address or has no password. This writes the rows itself because
 * Better Auth applies the sign-up rules, which do not cover the admin, to every
 * account it creates.
 */
export async function ensureAdmin(
	{ auth, db }: { auth: Auth; db: Database },
	{ name, email, password }: Admin,
): Promise<"created" | "present" | "taken"> {
	const context = await auth.$context;
	const hash = await context.password.hash(password);
	const id = crypto.randomUUID();
	const address = email.toLowerCase();
	return db.transaction(async (tx) => {
		const created = await tx
			.insert(user)
			.values({ id, name, email: address, emailVerified: true })
			.onConflictDoNothing({ target: user.email })
			.returning({ id: user.id });
		if (created.length === 0) {
			const [match] = await tx
				.select({ id: user.id })
				.from(user)
				.innerJoin(account, eq(account.userId, user.id))
				.where(
					and(
						eq(user.email, address),
						eq(user.emailVerified, true),
						eq(account.providerId, "credential"),
					),
				);
			return match ? "present" : "taken";
		}
		await tx.insert(account).values({
			id: crypto.randomUUID(),
			userId: id,
			accountId: id,
			providerId: "credential",
			password: hash,
			updatedAt: new Date(),
		});
		return "created";
	});
}
