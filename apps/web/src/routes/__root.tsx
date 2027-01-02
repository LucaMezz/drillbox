import { Toaster } from "@drillbox/ui/components/sonner";
import type { QueryClient } from "@tanstack/react-query";
import { ReactQueryDevtools } from "@tanstack/react-query-devtools";
import {
	createRootRouteWithContext,
	HeadContent,
	Outlet,
} from "@tanstack/react-router";
import { TanStackRouterDevtools } from "@tanstack/react-router-devtools";

import { ThemeProvider } from "@/components/theme-provider";
import type { orpc } from "@/utils/orpc";

import "../index.css";

export interface RouterAppContext {
	orpc: typeof orpc;
	queryClient: QueryClient;
}

export const Route = createRootRouteWithContext<RouterAppContext>()({
	component: RootComponent,
	head: () => ({
		meta: [
			{
				title: "drillbox",
			},
			{
				name: "description",
				content: "Practise code, SQL, Dockerfiles and more on your own server",
			},
		],
		links: [
			{
				rel: "icon",
				href: "/favicon.ico",
			},
		],
	}),
});

function RootComponent() {
	return (
		<>
			<HeadContent />
			<ThemeProvider
				attribute="class"
				defaultTheme="dark"
				disableTransitionOnChange
				storageKey="vite-ui-theme"
			>
				<Outlet />
				<Toaster richColors />
			</ThemeProvider>
			{/* In the middle of the bottom edge: the corners hold the sidebar's
			    controls and the chat's. */}
			<TanStackRouterDevtools
				position="bottom-left"
				toggleButtonProps={{ style: { left: "calc(50% - 9rem)" } }}
			/>
			<div className="fixed bottom-2 left-1/2 z-50">
				<ReactQueryDevtools position="bottom" buttonPosition="relative" />
			</div>
		</>
	);
}
