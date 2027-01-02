import { oauthProviderClient } from "@better-auth/oauth-provider/client";
import { twoFactorClient } from "better-auth/client/plugins";
import { createAuthClient } from "better-auth/react";

import { pageUrl } from "./page-url";

export const authClient = createAuthClient({
	baseURL: pageUrl("/api/auth"),
	plugins: [twoFactorClient(), oauthProviderClient()],
});
