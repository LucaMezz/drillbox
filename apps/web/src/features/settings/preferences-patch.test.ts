import { describe, expect, it } from "vitest";

import { applyPatch } from "./preferences-patch";

const preferences = {
	theme: "dark" as const,
	editor: {
		fontSize: 14,
		tabSize: 4 as const,
		keymap: "default" as const,
		wordWrap: false,
	},
	assistant: {
		enabled: true,
		hints: "guided" as const,
		tools: { get_profile: "allow" as const },
	},
};

describe("applyPatch", () => {
	it("changes only the given fields", () => {
		const result = applyPatch(preferences, { editor: { fontSize: 18 } });

		expect(result).toEqual({
			...preferences,
			editor: { ...preferences.editor, fontSize: 18 },
		});
		expect(preferences.editor.fontSize).toBe(14);
	});

	it("keeps the permissions of other tools", () => {
		const result = applyPatch(preferences, {
			assistant: { tools: { get_preferences: "off" } },
		});

		expect(result.assistant.tools).toEqual({
			get_profile: "allow",
			get_preferences: "off",
		});
	});
});
