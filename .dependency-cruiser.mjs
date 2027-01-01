/** @type {import("dependency-cruiser").IConfiguration} */
export default {
	forbidden: [
		{
			name: "no-circular",
			severity: "error",
			from: {},
			to: { circular: true },
		},
		{
			name: "no-package-to-app",
			severity: "error",
			from: { path: "^packages/" },
			to: { path: "^apps/" },
		},
		{
			name: "no-app-to-app",
			severity: "error",
			from: { path: "^apps/([^/]+)/" },
			to: { path: "^apps/", pathNot: "^apps/$1/" },
		},
		{
			name: "core-imports-nothing-internal",
			severity: "error",
			from: { path: "^packages/core/" },
			to: { path: "^(apps|packages)/", pathNot: "^packages/core/" },
		},
		{
			name: "not-to-unresolvable",
			severity: "error",
			from: {},
			to: {
				couldNotResolve: true,
				pathNot: "routeTree\\.gen$|^(astro|virtual):",
			},
		},
	],
	options: {
		parser: "swc",
		doNotFollow: { path: "node_modules" },
		exclude: {
			path: "(^|/)(node_modules|dist|coverage|\\.astro|\\.turbo)/",
		},
		enhancedResolveOptions: {
			exportsFields: ["exports"],
			conditionNames: ["import", "require", "node", "default", "types"],
			mainFields: ["module", "main", "types"],
		},
	},
};
