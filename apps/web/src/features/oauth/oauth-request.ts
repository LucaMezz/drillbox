import { pageUrl } from "@/lib/page-url";

/** Whether Better Auth sent the browser here in the middle of an app signing in. */
export function isOAuthRequest() {
	const query = new URLSearchParams(window.location.search);
	return query.has("client_id") && query.has("sig");
}

/** Where to resume that, for the ways of signing in that leave this page. */
export function resumeOAuthUrl() {
	return isOAuthRequest()
		? pageUrl(`/api/auth/oauth2/authorize${window.location.search}`)
		: null;
}
