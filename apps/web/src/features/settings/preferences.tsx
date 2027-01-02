import { useTheme } from "@/components/theme-provider";

import { SelectRow, SwitchRow } from "./preference-rows";
import { PreferencesForm } from "./preferences-form";
import { SettingsCard, SettingsPage } from "./settings-section";

const themes = [
	{ value: "dark", label: "Dark" },
	{ value: "light", label: "Light" },
	{ value: "system", label: "Same as device" },
] as const;

const fontSizes = Array.from({ length: 15 }, (_, index) => ({
	value: index + 10,
	label: `${index + 10} px`,
}));

const tabSizes = [
	{ value: 2, label: "2 spaces" },
	{ value: 4, label: "4 spaces" },
	{ value: 8, label: "8 spaces" },
] as const;

const keymaps = [
	{ value: "default", label: "Default" },
	{ value: "vim", label: "Vim" },
	{ value: "emacs", label: "Emacs" },
] as const;

export function PreferencesSettings() {
	const { setTheme } = useTheme();
	return (
		<SettingsPage title="Preferences">
			<PreferencesForm>
				{({ theme, editor }, update) => (
					<>
						<SettingsCard title="Appearance">
							<SelectRow
								label="Theme"
								value={theme}
								options={themes}
								onChange={(value) => {
									setTheme(value);
									update({ theme: value });
								}}
							/>
						</SettingsCard>
						<SettingsCard title="Editor">
							<SelectRow
								label="Font size"
								value={editor.fontSize}
								options={fontSizes}
								onChange={(fontSize) => update({ editor: { fontSize } })}
							/>
							<SelectRow
								label="Tab size"
								value={editor.tabSize}
								options={tabSizes}
								onChange={(tabSize) => update({ editor: { tabSize } })}
							/>
							<SelectRow
								label="Keymap"
								value={editor.keymap}
								options={keymaps}
								onChange={(keymap) => update({ editor: { keymap } })}
							/>
							<SwitchRow
								label="Word wrap"
								checked={editor.wordWrap}
								onChange={(wordWrap) => update({ editor: { wordWrap } })}
							/>
						</SettingsCard>
					</>
				)}
			</PreferencesForm>
		</SettingsPage>
	);
}
