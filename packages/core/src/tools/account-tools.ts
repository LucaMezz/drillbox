import { z } from "zod";

import type { AccessKeys } from "../access-keys";
import { NotFoundError } from "../errors";
import {
	type PreferencesPatch,
	type PreferencesService,
	preferencesPatchSchema,
} from "../preferences";
import type { Tool } from "./registry";

export interface UserDirectory {
	find(
		userId: string,
	): Promise<{ id: string; name: string; email: string } | null>;
}

// Tool permissions are left out, or a tool could switch itself on.
const updatePreferencesInput = preferencesPatchSchema
	.extend({
		assistant: preferencesPatchSchema.shape.assistant
			.unwrap()
			.omit({ tools: true })
			.optional(),
	})
	.describe("Send only the fields to change.");

export function accountTools({
	users,
	preferences,
	accessKeys,
}: {
	users: UserDirectory;
	preferences: PreferencesService;
	accessKeys: AccessKeys;
}): Tool[] {
	return [
		{
			name: "get_profile",
			resource: "profile",
			description: "Get the name and email of the signed-in user.",
			access: "read",
			shownInChat: true,
			inputSchema: z.object({}),
			async run(_input, { userId }) {
				const user = await users.find(userId);
				if (!user) throw new NotFoundError("User not found");
				return { id: user.id, name: user.name, email: user.email };
			},
		},
		{
			name: "get_preferences",
			resource: "preferences",
			description: "Get the user's theme, editor and assistant preferences.",
			access: "read",
			shownInChat: true,
			inputSchema: z.object({}),
			run: (_input, { userId }) => preferences.get(userId),
		},
		{
			name: "update_preferences",
			resource: "preferences",
			description: "Change the user's theme, editor or assistant preferences.",
			access: "write",
			shownInChat: true,
			inputSchema: updatePreferencesInput,
			run: (input, { userId }) =>
				preferences.update(userId, input as PreferencesPatch),
		},
		{
			name: "list_access_keys",
			resource: "accessKeys",
			description:
				"List the user's access keys: names, permissions and dates, never the keys themselves.",
			access: "read",
			shownInChat: true,
			inputSchema: z.object({}),
			run: (_input, { userId }) => accessKeys.list(userId),
		},
	];
}
