import { beforeEach, describe, expect, it } from "vitest";

import { NotFoundError } from "../errors";
import {
	type AccessKeyRecord,
	type AccessKeyRepository,
	AccessKeyService,
	createAccessKeySchema,
} from "./index";

class InMemoryAccessKeys implements AccessKeyRepository {
	rows: AccessKeyRecord[] = [];
	async insert(record: AccessKeyRecord) {
		this.rows.push(record);
	}
	async listByUser(userId: string) {
		return this.rows.filter((row) => row.userId === userId);
	}
	async delete(userId: string, id: string) {
		const before = this.rows.length;
		this.rows = this.rows.filter(
			(row) => row.userId !== userId || row.id !== id,
		);
		return this.rows.length < before;
	}
	async findByHash(hash: string) {
		return this.rows.find((row) => row.hash === hash) ?? null;
	}
	async touch(id: string, at: Date) {
		for (const row of this.rows) if (row.id === id) row.lastUsedAt = at;
	}
}

const day = 24 * 60 * 60 * 1000;
let repository: InMemoryAccessKeys;
let now: Date;
let service: AccessKeyService;

beforeEach(() => {
	repository = new InMemoryAccessKeys();
	now = new Date("2027-01-01T00:00:00Z");
	service = new AccessKeyService(repository, () => now);
});

describe("create", () => {
	it("returns the token once and stores only its SHA-256 hash", async () => {
		const { key, token } = await service.create("user-1", {
			name: "Laptop",
			scopes: ["read"],
		});
		expect(token).toMatch(/^dbx_[0-9a-f]{64}$/);
		const digest = await crypto.subtle.digest(
			"SHA-256",
			new TextEncoder().encode(token),
		);
		const hash = [...new Uint8Array(digest)]
			.map((byte) => byte.toString(16).padStart(2, "0"))
			.join("");
		expect(repository.rows[0]?.hash).toBe(hash);
		expect(JSON.stringify(repository.rows)).not.toContain(token);
		expect(token.startsWith(key.prefix)).toBe(true);
		expect(key).toEqual({
			id: repository.rows[0]?.id,
			name: "Laptop",
			prefix: key.prefix,
			scopes: ["read"],
			createdAt: now,
			lastUsedAt: null,
			expiresAt: null,
		});
	});

	it("makes a different token each time", async () => {
		const input = { name: "Laptop", scopes: ["read" as const] };
		const first = await service.create("user-1", input);
		const second = await service.create("user-1", input);
		expect(first.token).not.toBe(second.token);
		expect(first.key.id).not.toBe(second.key.id);
	});
});

describe("list", () => {
	it("returns the user's own keys without hash or owner", async () => {
		await service.create("user-1", { name: "Mine", scopes: ["read"] });
		await service.create("user-2", { name: "Theirs", scopes: ["read"] });
		const keys = await service.list("user-1");
		expect(keys.map(({ name }) => name)).toEqual(["Mine"]);
		expect(keys[0]).not.toHaveProperty("hash");
		expect(keys[0]).not.toHaveProperty("userId");
	});
});

describe("revoke", () => {
	it("stops the key from working", async () => {
		const { key, token } = await service.create("user-1", {
			name: "Laptop",
			scopes: ["read"],
		});
		await service.revoke("user-1", key.id);
		expect(await service.verify(token)).toBeNull();
	});

	it("reports another user's key as not found and keeps it", async () => {
		const { key, token } = await service.create("user-1", {
			name: "Laptop",
			scopes: ["read"],
		});
		await expect(service.revoke("user-2", key.id)).rejects.toBeInstanceOf(
			NotFoundError,
		);
		expect(await service.verify(token)).not.toBeNull();
	});
});

describe("verify", () => {
	it("returns the owner and scopes, and records the use", async () => {
		const { token } = await service.create("user-1", {
			name: "Laptop",
			scopes: ["read", "write"],
		});
		now = new Date(now.getTime() + day);
		expect(await service.verify(token)).toEqual({
			userId: "user-1",
			scopes: ["read", "write"],
		});
		expect((await service.list("user-1"))[0]?.lastUsedAt).toEqual(now);
	});

	it("rejects a key from the moment it expires", async () => {
		const { key, token } = await service.create("user-1", {
			name: "Laptop",
			scopes: ["read"],
			expiresInDays: 30,
		});
		const expiry = now.getTime() + 30 * day;
		expect(key.expiresAt).toEqual(new Date(expiry));
		now = new Date(expiry - 1);
		expect(await service.verify(token)).not.toBeNull();
		now = new Date(expiry);
		expect(await service.verify(token)).toBeNull();
	});

	it.each(["", "dbx_", "dbx_unknown", "Bearer x"])("rejects %j", async (t) => {
		expect(await service.verify(t)).toBeNull();
	});
});

describe("createAccessKeySchema", () => {
	const valid = { name: " Laptop ", scopes: ["read"] };

	it("trims the name", () => {
		expect(createAccessKeySchema.parse(valid).name).toBe("Laptop");
	});

	it.each([
		{ ...valid, name: " " },
		{ ...valid, scopes: [] },
		{ ...valid, scopes: ["read", "read"] },
		{ ...valid, scopes: ["admin"] },
		{ ...valid, expiresInDays: 0 },
		{ ...valid, expiresInDays: 1.5 },
	])("rejects %j", (input) => {
		expect(createAccessKeySchema.safeParse(input).success).toBe(false);
	});
});
