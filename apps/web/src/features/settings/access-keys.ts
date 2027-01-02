import type { AppRouterClient } from "@drillbox/api/routers/index";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { orpc } from "@/utils/orpc";

export type AccessKey = Awaited<
	ReturnType<AppRouterClient["accessKeys"]["list"]>
>[number];

export function useAccessKeys() {
	return useQuery(orpc.accessKeys.list.queryOptions());
}

function useRefreshAccessKeys() {
	const queryClient = useQueryClient();
	return () =>
		queryClient.invalidateQueries({
			queryKey: orpc.accessKeys.list.queryKey(),
		});
}

export function useCreateAccessKey() {
	const onSuccess = useRefreshAccessKeys();
	return useMutation(orpc.accessKeys.create.mutationOptions({ onSuccess }));
}

export function useRevokeAccessKey() {
	const onSuccess = useRefreshAccessKeys();
	return useMutation(orpc.accessKeys.revoke.mutationOptions({ onSuccess }));
}

export function isExpired({ expiresAt }: AccessKey, now = new Date()) {
	return expiresAt !== null && expiresAt <= now;
}
