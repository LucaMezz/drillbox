import type { AccessKey } from "./access-keys";

type Permissions = AccessKey["permissions"];

/** The server refuses anything it does not know, so this only offers choices. */
export const permissionChoices = [
	{ id: "profile:read", label: "Read profile" },
	{ id: "preferences:read", label: "Read preferences" },
	{ id: "preferences:write", label: "Change preferences" },
	{ id: "accessKeys:read", label: "List access keys" },
	{ id: "docs:read", label: "Read documentation" },
];

export function permissionsFor(
	access: "read" | "full" | "custom",
	chosen: string[],
): Permissions {
	const ids = permissionChoices
		.map(({ id }) => id)
		.filter((id) => {
			if (access === "custom") return chosen.includes(id);
			return access === "full" || id.endsWith(":read");
		});
	return permissionsOf(ids);
}

/** From names such as `preferences:read`. Others, such as sign-in scopes, are left out. */
export function permissionsOf(ids: string[]): Permissions {
	const permissions: Record<string, string[]> = {};
	for (const id of ids) {
		const [resource = "", action] = id.split(":");
		if (!action) continue;
		permissions[resource] = [...(permissions[resource] ?? []), action];
	}
	return permissions as Permissions;
}

export function accessLabel(permissions: Permissions) {
	const granted = Object.entries(permissions).flatMap(([resource, actions]) =>
		actions.map((action) => `${resource}:${action}`),
	);
	const is = (access: "read" | "full") => {
		const ids = Object.entries(permissionsFor(access, [])).flatMap(
			([resource, actions]) => actions.map((action) => `${resource}:${action}`),
		);
		return ids.sort().join() === granted.sort().join();
	};
	if (is("full")) return "Full access";
	return is("read") ? "Read only" : "Custom";
}
