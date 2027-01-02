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
	const raw = expand(file ?? {}, env, []);
	if (!isMapping(raw)) {
		throw new ConfigError("The configuration file must be a mapping of keys");
	}
	const sources = new Map<string, string>();
	for (const [path, variable] of Object.entries(variables)) {
		if (!env[variable]) continue;
		setPath(raw, path.split("."), settingOf(path, env[variable]));
		sources.set(path, variable);
	}
	addSsoProvider(raw, env, sources);

	const result = instanceConfigSchema.safeParse(raw);
	if (result.success) return result.data;
	const problems = result.error.issues.map(({ path, message }) => {
		const key = path.join(".") || "configuration";
		const variable = sources.get(key);
		return `- ${key}${variable ? ` (from ${variable})` : ""}: ${message}`;
	});
	throw new ConfigError(`Invalid configuration:\n${problems.join("\n")}`);
}

/** Replaces `${VAR}` in strings, and drops keys left empty in the YAML. */
function expand(value: unknown, env: Env, path: (string | number)[]): unknown {
	if (typeof value === "string") {
		return value.replace(/\$\{(\w+)\}/g, (_match, name: string) => {
			const replacement = env[name];
			if (replacement === undefined) {
				throw new ConfigError(
					`Invalid configuration:\n- ${path.join(".")}: the environment variable ${name} is not set`,
				);
			}
			return replacement;
		});
	}
	if (Array.isArray(value)) {
		return value.map((item, index) => expand(item, env, [...path, index]));
	}
	if (isMapping(value)) {
		return Object.fromEntries(
			Object.entries(value)
				.filter(([, item]) => item !== null)
				.map(([key, item]) => [key, expand(item, env, [...path, key])]),
		);
	}
	return value;
}

function settingOf(path: string, text: string): unknown {
	if (!listSettings.includes(path)) return text;
	return text.split(",").filter((item) => item.trim() !== "");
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

/** The variables describe one provider: a new one, or changes to one in the file. */
function addSsoProvider(raw: Mapping, env: Env, sources: Map<string, string>) {
	const given = Object.entries(ssoVariables).filter(
		([, variable]) => env[variable],
	);
	if (given.length === 0) return;
	raw.auth ??= {};
	if (!isMapping(raw.auth)) return;
	raw.auth.sso ??= [];
	const providers = raw.auth.sso;
	if (!Array.isArray(providers)) return;

	// Without an id or issuer, the file may only be using them as `${VAR}`.
	const identified = env.DRILLBOX_SSO_ID || env.DRILLBOX_SSO_ISSUER;
	if (!identified && providers.length > 0) return;

	const id = env.DRILLBOX_SSO_ID || "sso";
	const existing = providers.findIndex(
		(provider) => isMapping(provider) && provider.id === id,
	);
	const index = existing === -1 ? providers.length : existing;
	providers[index] = {
		...(existing === -1 ? { id, name: "SSO" } : providers[existing]),
		...Object.fromEntries(given.map(([key, variable]) => [key, env[variable]])),
	};
	for (const [key, variable] of given) {
		sources.set(`auth.sso.${index}.${key}`, variable);
	}
}

function isMapping(value: unknown): value is Mapping {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}
