import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { orpc } from "@/utils/orpc";

import {
	applyPatch,
	type Preferences,
	type PreferencesPatch,
} from "./preferences-patch";

export function usePreferences() {
	return useQuery(orpc.preferences.get.queryOptions());
}

/** Shows a change at once, and takes it back if the server refuses it. */
export function useUpdatePreferences() {
	const queryClient = useQueryClient();
	const queryKey = orpc.preferences.get.queryKey();

	return useMutation({
		...orpc.preferences.update.mutationOptions(),
		// One at a time, so that the last change is also the last one saved.
		scope: { id: "preferences" },
		onMutate: async (patch: PreferencesPatch) => {
			await queryClient.cancelQueries({ queryKey });
			queryClient.setQueryData<Preferences>(
				queryKey,
				(current) => current && applyPatch(current, patch),
			);
		},
		// Also corrects a change that failed.
		onSettled: () => queryClient.invalidateQueries({ queryKey }),
	});
}
