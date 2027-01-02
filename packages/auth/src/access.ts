import { accessKeyResources } from "@drillbox/core/access-keys";
import { createAccessControl } from "better-auth/plugins/access";

const accessControl = createAccessControl(accessKeyResources);

/** Whether a key's permissions grant something, as Better Auth judges it. */
export function keyAccess(
	permissions: Record<string, string[]> | null | undefined,
) {
	const role = accessControl.newRole(permissions ?? {});
	return (
		resource: keyof typeof accessKeyResources,
		action: "read" | "write",
	) => role.authorize({ [resource]: [action] }).success;
}
