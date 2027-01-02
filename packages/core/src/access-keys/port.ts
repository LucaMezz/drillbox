import type {
	Access,
	AccessKeySummary,
	CreateAccessKey,
	Resource,
} from "./schema";

/** Who a key belongs to, and what it allows. */
export type KeyIdentity = {
	userId: string;
	allows(resource: Resource, access: Access): boolean;
};

/** Issuing and checking keys is the implementation's job. */
export interface AccessKeys {
	/** The token is returned here only: just its hash is stored. */
	create(
		userId: string,
		input: CreateAccessKey,
	): Promise<{ key: AccessKeySummary; token: string }>;
	list(userId: string): Promise<AccessKeySummary[]>;
	/** Throws `NotFoundError` when the user has no such key. */
	revoke(userId: string, id: string): Promise<void>;
	/** Null for a key that is unknown, revoked or expired. */
	verify(token: string): Promise<KeyIdentity | null>;
}
