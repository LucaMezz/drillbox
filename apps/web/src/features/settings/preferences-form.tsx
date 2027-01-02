import { Alert } from "@drillbox/ui/components/alert";
import type { ReactNode } from "react";

import { QueryView } from "@/components/query-view";

import type { Preferences, PreferencesPatch } from "./preferences-patch";
import { usePreferences, useUpdatePreferences } from "./use-preferences";

/** Loads the preferences for its content, which saves each change at once. */
export function PreferencesForm({
	children,
}: {
	children: (
		preferences: Preferences,
		update: (patch: PreferencesPatch) => void,
	) => ReactNode;
}) {
	const preferences = usePreferences();
	const update = useUpdatePreferences();
	return (
		<>
			{update.isError && (
				<Alert variant="destructive">
					Your change could not be saved. Try again.
				</Alert>
			)}
			<QueryView query={preferences}>
				{(data) => children(data, (patch) => update.mutate(patch))}
			</QueryView>
		</>
	);
}
