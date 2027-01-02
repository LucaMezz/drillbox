import { ConfigError } from "../errors";
import { type InstanceConfig, instanceConfigSchema } from "./schema";

type Env = Record<string, string | undefined>;
type Mapping = Record<string, unknown>;

const variables: Record<string, string> = {
	"auth.password.enabled": "DRILLBOX_PASSWORD_LOGIN",
	"auth.password.signUp": "DRILLBOX_PASSWORD_SIGNUP",
	"auth.password.minLength": "DRILLBOX_PASSWORD_MIN_LENGTH",
	"auth.signUp.enabled": "DRILLBOX_SIGNUP",
	"auth.signUp.allowedEmailDomains": "DRILLBOX_ALLOWED_EMAIL_DOMAINS",
	"auth.requireEmailVerification": "DRILLBOX_REQUIRE_EMAIL_VERIFICATION",
	"auth.sessionDays": "DRILLBOX_SESSION_DAYS",
	"auth.admin.name": "DRILLBOX_ADMIN_NAME",
	"auth.admin.email": "DRILLBOX_ADMIN_EMAIL",
	"auth.admin.password": "DRILLBOX_ADMIN_PASSWORD",
	trustedProxies: "DRILLBOX_TRUSTED_PROXIES",
	"account.allowDeletion": "DRILLBOX_ACCOUNT_DELETION",
	"smtp.host": "SMTP_HOST",
	"smtp.port": "SMTP_PORT",
	"smtp.secure": "SMTP_SECURE",
	"smtp.user": "SMTP_USER",
	"smtp.password": "SMTP_PASSWORD",
	"smtp.from": "SMTP_FROM",
	"mcp.enabled": "DRILLBOX_MCP",
	"mcp.dynamicClientRegistration": "DRILLBOX_MCP_DYNAMIC_REGISTRATION",
	"assistant.baseUrl": "ASSISTANT_BASE_URL",
	"assistant.apiKey": "ASSISTANT_API_KEY",
	"assistant.model": "ASSISTANT_MODEL",
};

const listSettings = ["auth.signUp.allowedEmailDomains", "trustedProxies"];

const ssoVariables: Record<string, string> = {
	id: "DRILLBOX_SSO_ID",
	name: "DRILLBOX_SSO_NAME",
	issuer: "DRILLBOX_SSO_ISSUER",
	clientId: "DRILLBOX_SSO_CLIENT_ID",
	clientSecret: "DRILLBOX_SSO_CLIENT_SECRET",
	signUp: "DRILLBOX_SSO_SIGNUP",
};

/**
 * Combines the parsed `drillbox.yml`, if any, with the environment, which wins.
 * An empty variable counts as unset, since Compose passes those for `${VAR:-}`.
 */
export function parseInstanceConfig({
	file,
	env,
}: {
	file?: unknown;
	env: Env;
}): InstanceConfig {
	const borrowed = new Set<string>();
	const raw = expand(file ?? {}, env, [], borrowed);
	if (!isMapping(raw)) {
		throw new ConfigError("The configuration file must be a mapping of keys");
	}
	const sources = new Map<string, string>();
	for (const [path, variable] of Object.entries(variables)) {
		if (!env[variable]) continue;
		setPath(raw, path.split("."), settingOf(path, env[variable]));
		sources.set(path, variable);
	}
	applySsoVariables(raw, env, sources, borrowed);

	const result = instanceConfigSchema.safeParse(raw);
	if (result.success) return result.data;
	const problems = result.error.issues.map(({ path, message }) => {
		const key = path.join(".") || "configuration";
		const variable = sources.get(key);
		return `- ${key}${variable ? ` (from ${variable})` : ""}: ${message}`;
	});
	throw new ConfigError(`Invalid configuration:\n${problems.join("\n")}`);
}

/**
 * Replaces `${VAR}` in strings, adding each name to `borrowed`, and drops keys
 * left empty in the YAML.
 */
function expand(
	value: unknown,
	env: Env,
	path: (string | number)[],
	borrowed: Set<string>,
): unknown {
	if (typeof value === "string") {
		return value.replace(/\$\{(\w+)\}/g, (_match, name: string) => {
			const replacement = env[name];
			if (replacement === undefined) {
				throw new ConfigError(
					`Invalid configuration:\n- ${path.join(".")}: the environment variable ${name} is not set`,
				);
			}
			borrowed.add(name);
			return replacement;
		});
	}
	if (Array.isArray(value)) {
		return value.map((item, index) =>
			expand(item, env, [...path, index], borrowed),
		);
	}
	if (isMapping(value)) {
		return Object.fromEntries(
			Object.entries(value)
				.filter(([, item]) => item !== null)
				.map(([key, item]) => [
					key,
					expand(item, env, [...path, key], borrowed),
				]),
		);
	}
	return value;
}

function settingOf(path: string, text: string): unknown {
	if (!listSettings.includes(path)) return text;
	const items = text.split(",").filter((item) => item.trim() !== "");
	if (path === "auth.signUp.allowedEmailDomains" && items.length === 0) {
		// An empty list would mean any domain.
		throw new ConfigError(
			`Invalid configuration:\n- ${path} (from ${variables[path]}): no domain given`,
		);
	}
	return items;
}

/** Leaves a parent of the wrong type alone, for the schema to report. */
function setPath(target: Mapping, path: string[], value: unknown) {
	const [key, ...rest] = path;
	if (key === undefined) return;
	if (rest.length === 0) {
		target[key] = value;
		return;
	}
	target[key] ??= {};
	const child = target[key];
	if (isMapping(child)) setPath(child, rest, value);
}

/**
 * The variables describe one provider: the one named by `DRILLBOX_SSO_ID`, else
 * the only one in the file, else a new one.
 */
function applySsoVariables(
	raw: Mapping,
	env: Env,
	sources: Map<string, string>,
	borrowed: Set<string>,
) {
	const id = env.DRILLBOX_SSO_ID;
	const set = Object.entries(ssoVariables).filter(
		([, variable]) => env[variable],
	);
	if (set.length === 0) return;
	raw.auth ??= {};
	if (!isMapping(raw.auth)) return;
	raw.auth.sso ??= [];
	const providers = raw.auth.sso;
	if (!Array.isArray(providers)) return;

	// Without an id, a variable the file uses as `${VAR}` already has its place.
	const given =
		id || providers.length === 0
			? set
			: set.filter(([, variable]) => !borrowed.has(variable));
	if (given.length === 0) return;
	if (!id && providers.length > 1) {
		const names = given.map(([, variable]) => variable).join(", ");
		throw new ConfigError(
			`Invalid configuration:\n- auth.sso: set DRILLBOX_SSO_ID to say which provider ${names} applies to`,
		);
	}

	const existing = id
		? providers.findIndex(
				(provider) => isMapping(provider) && provider.id === id,
			)
		: providers.length - 1;
	const index = existing === -1 ? providers.length : existing;
	const base = existing === -1 ? { id: "sso", name: "SSO" } : providers[index];
	if (!isMapping(base)) return;
	providers[index] = {
		...base,
		...Object.fromEntries(given.map(([key, variable]) => [key, env[variable]])),
	};
	for (const [key, variable] of given) {
		sources.set(`auth.sso.${index}.${key}`, variable);
	}
}

function isMapping(value: unknown): value is Mapping {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}
