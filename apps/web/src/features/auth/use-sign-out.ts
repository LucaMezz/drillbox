import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";

import { authClient } from "@/lib/auth-client";
import { unwrap } from "@/lib/auth-result";

/**
 * Opens the sign-in page without the last user's data in memory. That includes
 * mutations, which hold passwords, access keys and recovery codes.
 */
export function useLeave() {
	const navigate = useNavigate();
	const queryClient = useQueryClient();
	return async () => {
		await navigate({ to: "/login" });
		queryClient.clear();
	};
}

export function useSignOut() {
	const leave = useLeave();
	return useMutation({
		mutationFn: () => unwrap(authClient.signOut()),
		onSuccess: leave,
		onError: (error) => toast.error(error.message),
	});
}
