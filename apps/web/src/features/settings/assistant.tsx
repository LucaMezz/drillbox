import type { InstanceConfig } from "@/lib/instance";

import { SelectRow, SwitchRow } from "./preference-rows";
import { PreferencesForm } from "./preferences-form";
import { SettingsCard, SettingsPage } from "./settings-section";

const hintStyles = [
	{ value: "nudge", label: "A small nudge" },
	{ value: "guided", label: "Step by step" },
	{ value: "full", label: "Full solutions" },
] as const;

const permissions = [
	{ value: "allow", label: "Allow" },
	{ value: "confirm", label: "Ask first" },
	{ value: "off", label: "Off" },
] as const;

// The tools and defaults of `packages/core/src/tools`: reading is allowed,
// changing something asks first.
const tools = [
	{ name: "get_profile", label: "Read your profile", initial: "allow" },
	{ name: "get_preferences", label: "Read your preferences", initial: "allow" },
	{
		name: "update_preferences",
		label: "Change your preferences",
		initial: "confirm",
	},
	{
		name: "list_access_keys",
		label: "List your access keys",
		initial: "allow",
	},
] as const;

export function AssistantSettings({ config }: { config: InstanceConfig }) {
	return (
		<SettingsPage title="Assistant">
			<PreferencesForm>
				{({ assistant }, update) => (
					<>
						{config.assistant && (
							<SettingsCard title="Assistant">
								<SwitchRow
									label="Assistant"
									description="Get help while you work on a challenge."
									checked={assistant.enabled}
									onChange={(enabled) => update({ assistant: { enabled } })}
								/>
								<SelectRow
									label="Hints"
									description="How much it gives away."
									value={assistant.hints}
									options={hintStyles}
									onChange={(hints) => update({ assistant: { hints } })}
								/>
							</SettingsCard>
						)}
						<SettingsCard
							title="Tools"
							description={
								config.mcp
									? "What the assistant may do. Tools that are off are hidden from connected apps too."
									: "What the assistant may do."
							}
						>
							{tools.map(({ name, label, initial }) => (
								<SelectRow
									key={name}
									label={label}
									value={assistant.tools[name] ?? initial}
									options={permissions}
									onChange={(permission) =>
										update({ assistant: { tools: { [name]: permission } } })
									}
								/>
							))}
						</SettingsCard>
					</>
				)}
			</PreferencesForm>
		</SettingsPage>
	);
}
