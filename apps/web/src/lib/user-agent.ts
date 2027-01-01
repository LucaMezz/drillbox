// The first match wins: most browsers also name the ones they imitate.
const browsers: [RegExp, string][] = [
	[/Edg/, "Edge"],
	[/OPR\//, "Opera"],
	[/Firefox|FxiOS/, "Firefox"],
	[/Chrome|CriOS/, "Chrome"],
	[/Safari/, "Safari"],
];
const systems: [RegExp, string][] = [
	[/Android/, "Android"],
	[/iPhone|iPad/, "iOS"],
	[/Windows/, "Windows"],
	[/Mac OS X/, "macOS"],
	[/Linux/, "Linux"],
];

/** A short label such as "Firefox on Linux", for a list of sessions. */
export function describeUserAgent(userAgent: string | null | undefined) {
	const browser = find(browsers, userAgent);
	const system = find(systems, userAgent);
	if (browser && system) return `${browser} on ${system}`;
	return browser ?? system ?? "Unknown device";
}

function find(candidates: [RegExp, string][], userAgent = "" as string | null) {
	return candidates.find(([pattern]) => pattern.test(userAgent ?? ""))?.[1];
}
