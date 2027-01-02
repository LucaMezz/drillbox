import type { AppRouterClient } from "@drillbox/api/routers/index";

type PreferencesApi = AppRouterClient["preferences"];
export type Preferences = Awaited<ReturnType<PreferencesApi["get"]>>;
export type PreferencesPatch = Parameters<PreferencesApi["update"]>[0];

/** What the server will answer to an update, for showing it at once. */
export function applyPatch(
	preferences: Preferences,
	patch: PreferencesPatch,
): Preferences {
	return {
		theme: patch.theme ?? preferences.theme,
		editor: { ...preferences.editor, ...patch.editor },
		assistant: {
			...preferences.assistant,
			...patch.assistant,
			tools: { ...preferences.assistant.tools, ...patch.assistant?.tools },
		},
	};
}
