import { Button } from "@drillbox/ui/components/button";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuGroup,
	DropdownMenuItem,
	DropdownMenuLabel,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from "@drillbox/ui/components/dropdown-menu";
import { Skeleton } from "@drillbox/ui/components/skeleton";
import { useNavigate } from "@tanstack/react-router";

import { useSignOut } from "@/features/auth/use-sign-out";
import { authClient } from "@/lib/auth-client";

export default function UserMenu() {
	const navigate = useNavigate();
	const signOut = useSignOut();
	const { data: session } = authClient.useSession();

	if (!session) return <Skeleton className="h-9 w-24" />;

	return (
		<DropdownMenu>
			<DropdownMenuTrigger render={<Button variant="outline" />}>
				{session.user.name}
			</DropdownMenuTrigger>
			<DropdownMenuContent align="end" className="w-56">
				<DropdownMenuGroup>
					<DropdownMenuLabel className="truncate">
						{session.user.email}
					</DropdownMenuLabel>
					<DropdownMenuSeparator />
					<DropdownMenuItem
						onClick={() => navigate({ to: "/settings/account" })}
					>
						Settings
					</DropdownMenuItem>
					<DropdownMenuItem onClick={() => signOut.mutate()}>
						Sign out
					</DropdownMenuItem>
				</DropdownMenuGroup>
			</DropdownMenuContent>
		</DropdownMenu>
	);
}
