import type { Auth } from "@drillbox/auth";
import { keyAccess } from "@drillbox/auth/access";
import {
	type AccessKeySummary,
	type AccessKeys,
	type CreateAccessKey,
	type KeyPermissions,
	keyPermissionsSchema,
} from "@drillbox/core/access-keys";
import { NotFoundError } from "@drillbox/core/errors";
import type { DrizzleAccessKeyRepository } from "@drillbox/db/repositories/access-keys";

const daySeconds = 24 * 60 * 60;

/** Access keys as Better Auth API keys. Their permissions are the key's own. */
export class BetterAuthAccessKeys implements AccessKeys {
	constructor(
		private readonly auth: Auth,
		private readonly repository: DrizzleAccessKeyRepository,
	) {}

	async create(
		userId: string,
		{ name, permissions, expiresInDays }: CreateAccessKey,
	) {
		const created = await this.auth.api.createApiKey({
			body: {
				userId,
				name,
				permissions,
				...(expiresInDays && { expiresIn: expiresInDays * daySeconds }),
			},
		});
		return {
			key: summaryOf({ ...created, permissions }),
			token: created.key,
		};
	}

	async list(userId: string): Promise<AccessKeySummary[]> {
		return (await this.repository.listByUser(userId)).map((row) =>
			summaryOf({
				...row,
				permissions: knownOnly(row.permissions && JSON.parse(row.permissions)),
			}),
		);
	}

	async revoke(userId: string, id: string) {
		if (!(await this.repository.delete(userId, id))) {
			throw new NotFoundError("Access key not found");
		}
	}

	async verify(token: string) {
		const { valid, key } = await this.auth.api.verifyApiKey({
			body: { key: token },
		});
		if (!valid || !key) return null;
		return {
			userId: key.referenceId,
			allows: keyAccess(key.permissions),
		};
	}
}

/** Anything no longer known is not shown, as it grants nothing. */
function knownOnly(permissions: unknown): KeyPermissions {
	const parsed = keyPermissionsSchema.safeParse(permissions);
	return parsed.success ? parsed.data : {};
}

function summaryOf(key: {
	id: string;
	name: string | null;
	start: string | null;
	permissions: KeyPermissions;
	createdAt: Date;
	lastRequest: Date | null;
	expiresAt: Date | null;
}): AccessKeySummary {
	return {
		id: key.id,
		name: key.name ?? "",
		prefix: key.start ?? "",
		permissions: key.permissions,
		createdAt: key.createdAt,
		lastUsedAt: key.lastRequest,
		expiresAt: key.expiresAt,
	};
}
