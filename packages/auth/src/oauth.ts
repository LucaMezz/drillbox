import { cimd } from "@better-auth/cimd";
import { fetchClientMetadataResource } from "@better-auth/cimd/node";
import { mcp } from "@better-auth/mcp";
import { accessKeyResources } from "@drillbox/core/access-keys";
import type { InstanceConfig } from "@drillbox/core/config";
import { jwt } from "better-auth/plugins";

/** What an app can ask for: the same permissions an access key can hold. */
export const permissionScopes = Object.entries(accessKeyResources).flatMap(
	([resource, actions]) => actions.map((action) => `${resource}:${action}`),
);

/** The plugins that let apps sign in to the MCP server. */
export function oauthPlugins(
	config: InstanceConfig,
	{ resource, webOrigin }: { resource: string; webOrigin: string },
) {
	const dynamic = config.mcp.dynamicClientRegistration;
	return [
		jwt({ disableSettingJwtHeader: true }),
		mcp({
			loginPage: `${webOrigin}/login`,
			consentPage: `${webOrigin}/consent`,
			resource,
			scopes: ["openid", "offline_access", ...permissionScopes],
			allowDynamicClientRegistration: dynamic,
			allowUnauthenticatedClientRegistration: dynamic,
			clientRegistrationDefaultApplicationType: "infer",
			clientRegistrationDefaultScopes: ["offline_access", ...permissionScopes],
		}),
		cimd({ fetchClientMetadataResource, metadataProfile: "mcp-2026-07-28" }),
	] as const;
}

/** Only sign-in endpoints are for the public: clients are not managed by users. */
export const closedOAuthPaths = [
	// Session tokens as JWTs, which could pass for access tokens.
	"/token",
	...[
		"create-client",
		"delete-client",
		"get-client",
		"get-clients",
		"update-client",
		"client/rotate-secret",
		"client/rotate-keys",
		"update-consent",
	].map((action) => `/oauth2/${action}`),
	...["create-client", "update-client", "resources"].map(
		(action) => `/admin/oauth2/${action}`,
	),
];
