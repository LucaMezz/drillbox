import type { InstanceConfig } from "@drillbox/core/config";

import type { Auth } from "./index";

type Admin = NonNullable<InstanceConfig["auth"]["admin"]>;

/**
 * Creates the configured admin unless its email already has an account. That one
 * is "present" if it could be the admin, and gets the role, and "taken" if its
 * owner never proved to have the address or has no password.
 */
export async function ensureAdmin(
	{ auth }: { auth: Auth },
	{ name, email, password }: Admin,
): Promise<"created" | "present" | "taken"> {
	const { internalAdapter } = await auth.$context;
	const find = () =>
		internalAdapter.findUserByEmail(email, { includeAccounts: true });

	let existing = await find();
	if (!existing) {
		try {
			await auth.api.createUser({
				body: {
					name,
					email,
					password,
					role: "admin",
					data: { emailVerified: true },
				},
			});
			return "created";
		} catch (error) {
			// Another instance may have created it just now.
			existing = await find();
			if (!existing) throw error;
		}
	}

	const { user, accounts } = existing;
	const couldBeAdmin =
		user.emailVerified &&
		accounts.some(({ providerId }) => providerId === "credential");
	if (!couldBeAdmin) return "taken";
	await internalAdapter.updateUser(user.id, { role: "admin" });
	return "present";
}
