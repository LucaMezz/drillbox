import { z } from "zod";

export const scopeSchema = z.enum(["read", "write"]);
export type Scope = z.infer<typeof scopeSchema>;

export const createAccessKeySchema = z.object({
	name: z.string().trim().min(1).max(64),
	scopes: z
		.array(scopeSchema)
		.min(1)
		.refine((scopes) => new Set(scopes).size === scopes.length, {
			error: "Scopes must be unique",
		}),
	expiresInDays: z.int().min(1).max(3650).optional(),
});
export type CreateAccessKey = z.infer<typeof createAccessKeySchema>;

export const accessKeySummarySchema = z.object({
	id: z.string(),
	name: z.string(),
	prefix: z.string(),
	scopes: z.array(scopeSchema),
	createdAt: z.date(),
	lastUsedAt: z.date().nullable(),
	expiresAt: z.date().nullable(),
});
export type AccessKeySummary = z.infer<typeof accessKeySummarySchema>;

export type AccessKeyRecord = AccessKeySummary & {
	userId: string;
	hash: string;
};
