import { Button } from "@drillbox/ui/components/button";
import { Link } from "@tanstack/react-router";
import { ArrowLeftIcon, LogOutIcon, MenuIcon } from "lucide-react";
import { type ReactNode, useState } from "react";

import { Logo } from "@/components/logo";
import { useSignOut } from "@/features/auth/use-sign-out";
import type { InstanceConfig } from "@/lib/instance";

import { settingsSections } from "./sections";

const itemClass =
	"text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground flex h-9 items-center gap-2 rounded-lg px-3 text-sm font-medium [&_svg]:size-4";

export function SettingsLayout({
	config,
	children,
}: {
	config: InstanceConfig;
	children: ReactNode;
}) {
	// Only matters on a small screen: from `md` up the sidebar is always there.
	const [menuOpen, setMenuOpen] = useState(false);
	const signOut = useSignOut();

	return (
		<div className="flex min-h-svh flex-col md:flex-row">
			<aside className="bg-sidebar text-sidebar-foreground flex shrink-0 flex-col border-b p-4 md:sticky md:top-0 md:h-svh md:w-64 md:border-r md:border-b-0">
				<div className="flex h-9 items-center justify-between md:px-2">
					<Logo />
					<Button
						variant="ghost"
						className="md:hidden"
						aria-expanded={menuOpen}
						aria-controls="settings-menu"
						onClick={() => setMenuOpen(!menuOpen)}
					>
						<MenuIcon aria-hidden />
						Menu
					</Button>
				</div>
				<nav
					id="settings-menu"
					aria-label="Settings"
					className={`${menuOpen ? "flex" : "hidden"} mt-4 flex-1 flex-col gap-1 md:flex`}
				>
					<Link to="/dashboard" className={itemClass}>
						<ArrowLeftIcon aria-hidden />
						Back to dashboard
					</Link>
					<hr className="my-2" />
					{settingsSections(config).map(({ to, label, icon: Icon }) => (
						<Link
							key={to}
							to={to}
							className={itemClass}
							activeProps={{
								className: "bg-sidebar-accent text-sidebar-accent-foreground",
							}}
							onClick={() => setMenuOpen(false)}
						>
							<Icon aria-hidden />
							{label}
						</Link>
					))}
					<hr className="my-2" />
					<button
						type="button"
						className={itemClass}
						disabled={signOut.isPending}
						onClick={() => signOut.mutate()}
					>
						<LogOutIcon aria-hidden />
						Sign out
					</button>
				</nav>
			</aside>
			<main className="flex-1 p-4 md:p-10">
				<div className="mx-auto flex max-w-160 flex-col gap-4">{children}</div>
			</main>
		</div>
	);
}
