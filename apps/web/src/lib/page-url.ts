/**
 * The full address of a page in this app. The auth server redirects here, and it
 * would resolve a bare path against its own address, which differs in development.
 */
export function pageUrl(path: `/${string}`) {
	return new URL(path, window.location.origin).toString();
}
