import { NotFoundError } from "../errors";
import type {
	AccessKeyRecord,
	AccessKeySummary,
	CreateAccessKey,
	Scope,
} from "./schema";

export interface AccessKeyRepository {
	insert(record: AccessKeyRecord): Promise<void>;
	listByUser(userId: string): Promise<AccessKeyRecord[]>;
	/** Returns false when the user has no such key. */
	delete(userId: string, id: string): Promise<boolean>;
	findByHash(hash: string): Promise<AccessKeyRecord | null>;
	touch(id: string, at: Date): Promise<void>;
}

const tokenPrefix = "dbx_";
const shownLength = tokenPrefix.length + 8;
const dayInMs = 24 * 60 * 60 * 1000;

export class AccessKeyService {
	constructor(
		private readonly repository: AccessKeyRepository,
		private readonly now: () => Date = () => new Date(),
	) {}

	/** The token is returned here only: just its hash is stored. */
	async create(
		userId: string,
		{ name, scopes, expiresInDays }: CreateAccessKey,
	): Promise<{ key: AccessKeySummary; token: string }> {
		const token =
			tokenPrefix + toHex(crypto.getRandomValues(new Uint8Array(32)));
		const createdAt = this.now();
		const record: AccessKeyRecord = {
			id: crypto.randomUUID(),
			userId,
			name,
			prefix: token.slice(0, shownLength),
			hash: await sha256(token),
			scopes,
			createdAt,
			lastUsedAt: null,
			expiresAt:
				expiresInDays === undefined
					? null
					: new Date(createdAt.getTime() + expiresInDays * dayInMs),
		};
		await this.repository.insert(record);
		return { key: summaryOf(record), token };
	}

	async list(userId: string): Promise<AccessKeySummary[]> {
		return (await this.repository.listByUser(userId)).map(summaryOf);
	}

	async revoke(userId: string, id: string): Promise<void> {
		if (!(await this.repository.delete(userId, id))) {
			throw new NotFoundError("Access key not found");
		}
	}

	async verify(
		token: string,
	): Promise<{ userId: string; scopes: Scope[] } | null> {
		if (!token.startsWith(tokenPrefix)) return null;
		const record = await this.repository.findByHash(await sha256(token));
		if (!record) return null;
		const now = this.now();
		if (record.expiresAt && record.expiresAt <= now) return null;
		await this.repository.touch(record.id, now);
		return { userId: record.userId, scopes: record.scopes };
	}
}

function summaryOf({
	userId: _userId,
	hash: _hash,
	...summary
}: AccessKeyRecord): AccessKeySummary {
	return summary;
}

async function sha256(text: string): Promise<string> {
	const digest = await crypto.subtle.digest(
		"SHA-256",
		new TextEncoder().encode(text),
	);
	return toHex(new Uint8Array(digest));
}

function toHex(bytes: Uint8Array): string {
	return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join(
		"",
	);
}
