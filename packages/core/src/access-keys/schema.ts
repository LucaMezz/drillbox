import { z } from "zod";

export const accessSchema = z.enum(["read", "write"]);
export type Access = z.infer<typeof accessSchema>;

/** What a key can be granted: each resource and what can be done with it. */
export const accessKeyResources = {
	profile: ["read"],
	preferences: ["read", "write"],
	accessKeys: ["read"],
	docs: ["read"],
} as const satisfies Record<string, readonly Access[]>;
export type Resource = keyof typeof accessKeyResources;

function actionsOn<const T extends readonly [Access, ...Access[]]>(actions: T) {
	return z
		.array(z.enum(actions))
		.min(1)
		.refine((chosen) => new Set(chosen).size === chosen.length, {
			error: "Actions must be unique",
		})
		.optional();
}

export const keyPermissionsSchema = z.strictObject({
	profile: actionsOn(accessKeyResources.profile),
	preferences: actionsOn(accessKeyResources.preferences),
	accessKeys: actionsOn(accessKeyResources.accessKeys),
	docs: actionsOn(accessKeyResources.docs),
});
export type KeyPermissions = z.infer<typeof keyPermissionsSchema>;

export const createAccessKeySchema = z.object({
	name: z.string().trim().min(1).max(64),
	permissions: keyPermissionsSchema.refine(
		(permissions) => Object.values(permissions).some(Boolean),
		{ error: "Grant at least one permission" },
	),
	expiresInDays: z.int().min(1).max(3650).optional(),
});
export type CreateAccessKey = z.infer<typeof createAccessKeySchema>;

export const accessKeySummarySchema = z.object({
	id: z.string(),
	name: z.string(),
	prefix: z.string(),
	permissions: keyPermissionsSchema,
	createdAt: z.date(),
	lastUsedAt: z.date().nullable(),
	expiresAt: z.date().nullable(),
});
export type AccessKeySummary = z.infer<typeof accessKeySummarySchema>;
