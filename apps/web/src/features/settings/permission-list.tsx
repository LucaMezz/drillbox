import { Checkbox } from "@drillbox/ui/components/checkbox";
import { Label } from "@drillbox/ui/components/label";

import { permissionChoices } from "./permissions";

export function PermissionList({
	choices = permissionChoices,
	value,
	onChange,
	error,
}: {
	choices?: typeof permissionChoices;
	value: string[];
	onChange: (value: string[]) => void;
	error?: string | undefined;
}) {
	return (
		<fieldset className="flex flex-col gap-2">
			<legend className="sr-only">Permissions</legend>
			{choices.map(({ id, label }) => (
				<Label key={id}>
					<Checkbox
						checked={value.includes(id)}
						onCheckedChange={(checked) =>
							onChange(
								checked ? [...value, id] : value.filter((item) => item !== id),
							)
						}
					/>
					{label}
				</Label>
			))}
			{error && <p className="text-destructive text-sm">{error}</p>}
		</fieldset>
	);
}
