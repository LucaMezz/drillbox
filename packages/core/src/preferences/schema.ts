import { z } from "zod";

export const toolPermissionSchema = z.enum(["allow", "confirm", "off"]);
export type ToolPermission = z.infer<typeof toolPermissionSchema>;

const theme = z.enum(["light", "dark", "system"]);

const editor = {
	fontSize: z.int().min(10).max(24),
	tabSize: z.literal([2, 4, 8]),
	keymap: z.enum(["default", "vim", "emacs"]),
	wordWrap: z.boolean(),
};

const assistant = {
	enabled: z.boolean(),
	hints: z.enum(["nudge", "guided", "full"]),
	tools: z.record(z.string(), toolPermissionSchema),
};

export const preferencesSchema = z.object({
	theme,
	editor: z.object(editor),
	assistant: z.object(assistant),
});
export type Preferences = z.infer<typeof preferencesSchema>;

// Strict, so that a misspelt field is an error and not a change that did nothing.
export const preferencesPatchSchema = z
	.strictObject({
		theme,
		editor: z.strictObject(editor).partial(),
		assistant: z.strictObject(assistant).partial(),
	})
	.partial();
export type PreferencesPatch = z.infer<typeof preferencesPatchSchema>;

export const defaultPreferences: Preferences = {
	theme: "dark",
	editor: { fontSize: 14, tabSize: 4, keymap: "default", wordWrap: false },
	assistant: { enabled: true, hints: "guided", tools: {} },
};
