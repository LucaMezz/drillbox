import type { AccessKeySummary, AccessKeys, KeyIdentity } from "../access-keys";
import { NotFoundError } from "../errors";

const dayInMs = 24 * 60 * 60 * 1000;

/** Keys kept in memory, for tests of what uses them. */
export function memoryAccessKeys(now: () => Date = () => new Date()) {
	const records = new Map<
		string,
		{ userId: string; token: string; key: AccessKeySummary }
	>();
	const ownedBy = (userId: string) =>
		[...records.values()].filter((record) => record.userId === userId);

	return {
		async create(userId, { name, permissions, expiresInDays }) {
			const createdAt = now();
			const token = `dbx_${crypto.randomUUID()}`;
			const key: AccessKeySummary = {
				id: crypto.randomUUID(),
				name,
				prefix: token.slice(0, 12),
				permissions,
				createdAt,
				lastUsedAt: null,
				expiresAt:
					expiresInDays === undefined
						? null
						: new Date(createdAt.getTime() + expiresInDays * dayInMs),
			};
			records.set(key.id, { userId, token, key });
			return { key, token };
		},
		async list(userId) {
			return ownedBy(userId).map(({ key }) => key);
		},
		async revoke(userId, id) {
			if (records.get(id)?.userId !== userId) {
				throw new NotFoundError("Access key not found");
			}
			records.delete(id);
		},
		async verify(token): Promise<KeyIdentity | null> {
			const found = [...records.values()].find((r) => r.token === token);
			if (!found) return null;
			const { expiresAt, permissions } = found.key;
			if (expiresAt && expiresAt <= now()) return null;
			return {
				userId: found.userId,
				allows: (resource, access) =>
					permissions[resource]?.some((granted) => granted === access) ?? false,
			};
		},
	} satisfies AccessKeys;
}
