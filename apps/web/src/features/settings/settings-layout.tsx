import {
	Sidebar,
	SidebarContent,
	SidebarFooter,
	SidebarGroup,
	SidebarGroupContent,
	SidebarGroupLabel,
	SidebarHeader,
	SidebarInset,
	SidebarMenu,
	SidebarMenuButton,
	SidebarMenuItem,
	SidebarProvider,
	SidebarRail,
	SidebarTrigger,
	useSidebar,
} from "@drillbox/ui/components/sidebar";
import { Link } from "@tanstack/react-router";
import { ArrowLeftIcon, LogOutIcon } from "lucide-react";
import type { ReactNode } from "react";

import { Logo } from "@/components/logo";
import { AskButton } from "@/features/assistant/ask-button";
import { useSignOut } from "@/features/auth/use-sign-out";
import type { InstanceConfig } from "@/lib/instance";

import { settingsSections } from "./sections";

export function SettingsLayout({
	config,
	children,
}: {
	config: InstanceConfig;
	children: ReactNode;
}) {
	return (
		<SidebarProvider>
			<SettingsSidebar config={config} />
			<SidebarInset>
				<header className="flex h-14 items-center gap-2 border-b px-4">
					<SidebarTrigger />
					<span className="text-sm font-medium">Settings</span>
					<div className="ml-auto">
						<AskButton />
					</div>
				</header>
				<div className="mx-auto flex w-full max-w-160 flex-col gap-4 p-4 md:p-10">
					{children}
				</div>
			</SidebarInset>
		</SidebarProvider>
	);
}

function SettingsSidebar({ config }: { config: InstanceConfig }) {
	// On a small screen the sidebar is a sheet, which following a link closes.
	const { setOpenMobile } = useSidebar();
	const signOut = useSignOut();

	return (
		<Sidebar>
			<SidebarHeader>
				<div className="flex h-10 items-center px-2">
					<Logo />
				</div>
				<SidebarMenu>
					<SidebarMenuItem>
						<SidebarMenuButton render={<Link to="/dashboard" />}>
							<ArrowLeftIcon aria-hidden />
							<span>Back to dashboard</span>
						</SidebarMenuButton>
					</SidebarMenuItem>
				</SidebarMenu>
			</SidebarHeader>
			<SidebarContent>
				<SidebarGroup>
					<SidebarGroupLabel>Settings</SidebarGroupLabel>
					<SidebarGroupContent>
						<nav aria-label="Settings">
							<SidebarMenu>
								{settingsSections(config).map(({ to, label, icon: Icon }) => (
									<SidebarMenuItem key={to}>
										<SidebarMenuButton
											render={
												<Link to={to} activeProps={{ "data-active": true }} />
											}
											onClick={() => setOpenMobile(false)}
										>
											<Icon aria-hidden />
											<span>{label}</span>
										</SidebarMenuButton>
									</SidebarMenuItem>
								))}
							</SidebarMenu>
						</nav>
					</SidebarGroupContent>
				</SidebarGroup>
			</SidebarContent>
			<SidebarFooter>
				<SidebarMenu>
					<SidebarMenuItem>
						<SidebarMenuButton
							disabled={signOut.isPending}
							onClick={() => signOut.mutate()}
						>
							<LogOutIcon aria-hidden />
							<span>Sign out</span>
						</SidebarMenuButton>
					</SidebarMenuItem>
				</SidebarMenu>
			</SidebarFooter>
			<SidebarRail />
		</Sidebar>
	);
}
