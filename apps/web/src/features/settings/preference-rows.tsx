import { NativeSelect } from "@drillbox/ui/components/native-select";
import { Switch } from "@drillbox/ui/components/switch";

import { SettingRow } from "./settings-section";

type RowProps = { label: string; description?: string };

export function SelectRow<T extends string | number>({
	label,
	description,
	value,
	options,
	onChange,
}: RowProps & {
	value: T;
	options: readonly { value: T; label: string }[];
	onChange: (value: T) => void;
}) {
	return (
		<SettingRow label={label} description={description}>
			{(id) => (
				<NativeSelect
					id={id}
					value={value}
					onChange={(event) => {
						const chosen = options[event.target.selectedIndex];
						if (chosen) onChange(chosen.value);
					}}
				>
					{options.map((option) => (
						<option key={option.value} value={option.value}>
							{option.label}
						</option>
					))}
				</NativeSelect>
			)}
		</SettingRow>
	);
}

export function SwitchRow({
	label,
	description,
	checked,
	onChange,
}: RowProps & { checked: boolean; onChange: (checked: boolean) => void }) {
	return (
		<SettingRow label={label} description={description}>
			{(id) => (
				<Switch
					id={id}
					aria-labelledby={`${id}-label`}
					checked={checked}
					onCheckedChange={onChange}
				/>
			)}
		</SettingRow>
	);
}
