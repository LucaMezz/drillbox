import { z } from "zod";

// Environment variables, and `${VAR}` in the file, always arrive as strings.
const flag = z.preprocess((value) => {
	if (typeof value !== "string") return value;
	const text = value.trim().toLowerCase();
	if (["true", "1", "yes", "on"].includes(text)) return true;
	if (["false", "0", "no", "off"].includes(text)) return false;
	return value;
}, z.boolean());

function integer(min: number, max: number) {
	return z.preprocess(
		(value) =>
			typeof value === "string" && value.trim() !== "" ? Number(value) : value,
		z.int().min(min).max(max),
	);
}

const text = z.string().trim().min(1);
const secret = z.string().min(1);
const httpUrl = z.url({ protocol: /^https?$/ });

const domain = z
	.string()
	.trim()
	.toLowerCase()
	.transform((value) => value.replace(/^@/, ""))
	.pipe(z.string().min(1));

const proxy = z
	.string()
	.trim()
	.pipe(
		z.union([z.ipv4(), z.ipv6(), z.cidrv4(), z.cidrv6()], {
			error: "use IP addresses or CIDR ranges",
		}),
	);

const ssoProvider = z.strictObject({
	// Part of the callback URL. Better Auth calls password accounts "credential".
	id: z
		.string()
		.regex(/^[a-z0-9][a-z0-9_-]*$/, "use lower-case letters, digits, - and _")
		.refine((id) => id !== "credential", "this id is reserved"),
	name: text,
	issuer: httpUrl,
	clientId: text,
	clientSecret: secret,
	scopes: z.array(text).min(1).default(["openid", "profile", "email"]),
	signUp: flag.default(true),
});

const smtp = z
	.strictObject({
		host: text,
		port: integer(1, 65_535).default(587),
		secure: flag.optional(),
		user: text.optional(),
		password: secret.optional(),
		from: text,
	})
	// Port 465 is TLS from the first byte. The others upgrade with STARTTLS.
	.transform((value) => ({
		...value,
		secure: value.secure ?? value.port === 465,
	}));

export const instanceConfigSchema = z
	.strictObject({
		auth: z
			.strictObject({
				password: z
					.strictObject({
						enabled: flag.default(true),
						signUp: flag.default(true),
						// Better Auth accepts at most 128 characters.
						minLength: integer(1, 128).default(8),
					})
					.prefault({}),
				signUp: z
					.strictObject({
						enabled: flag.default(true),
						/** Empty means any domain. */
						allowedEmailDomains: z.array(domain).default([]),
					})
					.prefault({}),
				requireEmailVerification: flag.default(false),
				sessionDays: integer(1, 365).default(7),
				sso: z.array(ssoProvider).default([]),
				admin: z
					.strictObject({
						name: text.default("Admin"),
						email: z.email().toLowerCase(),
						password: secret,
					})
					.optional(),
			})
			.prefault({}),
		/** Reverse proxies in front of drillbox whose X-Forwarded-For is believed. */
		trustedProxies: z.array(proxy).default([]),
		account: z.strictObject({ allowDeletion: flag.default(true) }).prefault({}),
		smtp: smtp.optional(),
		mcp: z
			.strictObject({
				enabled: flag.default(true),
				// For apps that cannot identify themselves by a metadata address.
				dynamicClientRegistration: flag.default(false),
			})
			.prefault({}),
		assistant: z
			.strictObject({
				baseUrl: httpUrl,
				apiKey: secret.optional(),
				model: text,
			})
			.optional(),
	})
	.superRefine(({ auth, smtp }, ctx) => {
		const reject = (path: (string | number)[], message: string) =>
			ctx.addIssue({ code: "custom", path, message });

		if (!auth.password.enabled && auth.sso.length === 0) {
			reject(
				["auth", "password", "enabled"],
				"password login is off and there is no SSO provider, so nobody could sign in",
			);
		}
		if (auth.requireEmailVerification && !smtp) {
			reject(["auth", "requireEmailVerification"], "this needs smtp");
		}
		if (auth.admin && !auth.password.enabled) {
			reject(["auth", "admin"], "the admin account needs password login");
		}
		if (auth.admin && auth.admin.password.length < auth.password.minLength) {
			reject(
				["auth", "admin", "password"],
				`use at least ${auth.password.minLength} characters`,
			);
		}
		auth.sso.forEach(({ id }, index) => {
			if (auth.sso.findIndex((other) => other.id === id) !== index) {
				reject(["auth", "sso", index, "id"], `"${id}" is used twice`);
			}
		});
	});

export type InstanceConfig = z.output<typeof instanceConfigSchema>;
