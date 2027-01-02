import { useQuery } from "@tanstack/react-query";

import { QueryView } from "@/components/query-view";
import type { InstanceConfig } from "@/lib/instance";
import { orpc } from "@/utils/orpc";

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

/** "get_profile" as "Get profile". */
function toolLabel(name: string) {
	const words = name.replaceAll("_", " ");
	return words.charAt(0).toUpperCase() + words.slice(1);
}

export function AssistantSettings({ config }: { config: InstanceConfig }) {
	const tools = useQuery(orpc.assistant.tools.queryOptions());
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
							<QueryView query={tools}>
								{(list) =>
									list.map(({ name, description, permission }) => (
										<SelectRow
											key={name}
											label={toolLabel(name)}
											description={description}
											// The preferences already hold a change that is being saved.
											value={assistant.tools[name] ?? permission}
											options={permissions}
											onChange={(chosen) =>
												update({ assistant: { tools: { [name]: chosen } } })
											}
										/>
									))
								}
							</QueryView>
						</SettingsCard>
					</>
				)}
			</PreferencesForm>
		</SettingsPage>
	);
}
