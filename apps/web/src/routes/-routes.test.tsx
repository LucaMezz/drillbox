// @vitest-environment jsdom
// The "-" prefix keeps this file out of the router's file-based routes.
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
	createMemoryHistory,
	createRootRouteWithContext,
	createRouter,
	Outlet,
	RouterProvider,
} from "@tanstack/react-router";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { InstanceConfig } from "@/lib/instance";
import { authClient, session } from "@/testing/auth-client";
import { api } from "@/testing/orpc";
import { instanceConfig } from "@/testing/render";
import { orpc } from "@/utils/orpc";
import { Route as AssistantRoute } from "./_auth/assistant";
import { Route as DashboardRoute } from "./_auth/dashboard";
import { Route as AuthRoute } from "./_auth/route";
import { Route as AccountRoute } from "./_auth/settings/account";
import { Route as AssistantSettingsRoute } from "./_auth/settings/assistant";
import { Route as ConnectedAppsRoute } from "./_auth/settings/connected-apps";
import { Route as SettingsIndexRoute } from "./_auth/settings/index";
import { Route as PreferencesRoute } from "./_auth/settings/preferences";
import { Route as SettingsRoute } from "./_auth/settings/route";
import { Route as SecurityRoute } from "./_auth/settings/security";
import { Route as LoginRoute } from "./_guest/login";
import { Route as ResetPasswordRoute } from "./_guest/reset-password";
import { Route as GuestRoute } from "./_guest/route";
import { Route as SignupRoute } from "./_guest/signup";
import { Route as TwoFactorRoute } from "./_guest/two-factor";
import { Route as VerifyEmailRoute } from "./_guest/verify-email";
import { Route as ConsentRoute } from "./consent";
import { Route as IndexRoute } from "./index";

vi.mock("@/lib/auth-client", () => import("@/testing/auth-client"));
vi.mock("@/utils/orpc", () => import("@/testing/orpc"));
vi.mock("@drillbox/ui/hooks/use-mobile", () => ({ useIsMobile: () => false }));

// The same wiring as the generated `routeTree.gen.ts`, which tests cannot rely
// on: CI runs them before the build that writes it.
const root = createRootRouteWithContext<{ queryClient: QueryClient }>()({
	component: Outlet,
});
const attach = (route: unknown, options: object, parent: unknown) =>
	(route as { update: (options: object) => never }).update({
		...options,
		getParentRoute: () => parent,
	});
const page = (route: unknown, path: string, parent: unknown) =>
	attach(route, { id: path, path }, parent);

const auth = attach(AuthRoute, { id: "/_auth" }, root);
const guest = attach(GuestRoute, { id: "/_guest" }, root);
const settings = page(SettingsRoute, "/settings", auth);

const routeTree = root.addChildren([
	page(IndexRoute, "/", root),
	page(ConsentRoute, "/consent", root),
	(auth as typeof root).addChildren([
		page(AssistantRoute, "/assistant", auth),
		page(DashboardRoute, "/dashboard", auth),
		(settings as typeof root).addChildren([
			page(SettingsIndexRoute, "/", settings),
			page(AccountRoute, "/account", settings),
			page(AssistantSettingsRoute, "/assistant", settings),
			page(ConnectedAppsRoute, "/connected-apps", settings),
			page(PreferencesRoute, "/preferences", settings),
			page(SecurityRoute, "/security", settings),
		]),
	]),
	(guest as typeof root).addChildren([
		page(LoginRoute, "/login", guest),
		page(ResetPasswordRoute, "/reset-password", guest),
		page(SignupRoute, "/signup", guest),
		page(TwoFactorRoute, "/two-factor", guest),
		page(VerifyEmailRoute, "/verify-email", guest),
	]),
]);

const instance = { config: vi.fn() };
Object.assign(api, { instance });

afterEach(() => {
	cleanup();
	vi.clearAllMocks();
});

function visit(
	url: string,
	{
		signedIn = true,
		config = {},
	}: { signedIn?: boolean; config?: Partial<InstanceConfig> } = {},
) {
	const current = { data: signedIn ? session : null, error: null };
	authClient.getSession.mockResolvedValue(current);
	const queryClient = new QueryClient({
		defaultOptions: { queries: { retry: false } },
	});
	instance.config.mockResolvedValue(instanceConfig(config));
	queryClient.setQueryData(
		orpc.instance.config.queryKey(),
		instanceConfig(config),
	);
	const router = createRouter({
		routeTree,
		context: { queryClient },
		history: createMemoryHistory({ initialEntries: [url] }),
	});
	render(
		<QueryClientProvider client={queryClient}>
			<RouterProvider router={router} />
		</QueryClientProvider>,
	);
	return router;
}

const heading = (name: string) => screen.findByRole("heading", { name });
const at = (router: ReturnType<typeof visit>, path: string) =>
	waitFor(() => expect(router.state.location.pathname).toBe(path));

describe("pages that need a session", () => {
	it.each([
		"/",
		"/dashboard",
		"/assistant",
		"/settings/account",
		"/settings/security",
	])("sends a visitor from %s to sign in", async (url) => {
		const router = visit(url, { signedIn: false });

		await at(router, "/login");
		expect(await heading("Welcome back")).toBeDefined();
	});

	it("opens the dashboard from the root", async () => {
		const router = visit("/");

		expect(await heading("Dashboard")).toBeDefined();
		expect(router.state.location.pathname).toBe("/dashboard");
	});

	it("opens the account settings from the settings root", async () => {
		const router = visit("/settings");

		await at(router, "/settings/account");
		expect(await heading("Account")).toBeDefined();
	});

	it.each([
		["/settings/security", "Security"],
		["/settings/preferences", "Preferences"],
		["/settings/connected-apps", "Connected apps"],
		["/settings/assistant", "Assistant"],
	])("shows %s", async (url, title) => {
		visit(url);

		expect(
			await screen.findByRole("heading", { level: 1, name: title }),
		).toBeDefined();
	});

	it("explains why linking an account failed", async () => {
		visit("/settings/account?linkFailed=true&error=nope");

		expect(await screen.findByRole("alert")).toBeDefined();
	});

	it("shows the assistant page", async () => {
		const router = visit("/assistant");

		expect(
			await screen.findByRole("textbox", { name: "Message" }),
		).toBeDefined();
		expect(router.state.location.pathname).toBe("/assistant");
	});

	it.each([
		["/assistant", { assistant: false }, "/dashboard"],
		["/settings/assistant", { assistant: false }, "/settings/account"],
		[
			"/settings/connected-apps",
			{ mcp: false, appSignIn: false },
			"/settings/account",
		],
	])("refuses %s when it is switched off", async (url, config, target) => {
		const router = visit(url, { config });

		await at(router, target);
	});
});

describe("pages for signed-out visitors", () => {
	it.each(["/login", "/signup"])(
		"sends a signed-in user from %s to the dashboard",
		async (url) => {
			const router = visit(url);

			await at(router, "/dashboard");
		},
	);

	it("shows the failure of a single sign-on attempt", async () => {
		visit("/login?error=access_denied", { signedIn: false });

		expect(await screen.findByRole("alert")).toBeDefined();
	});

	it("offers sign-up", async () => {
		visit("/signup", { signedIn: false });

		expect(await heading("Create your account")).toBeDefined();
	});

	it("closes sign-up when the instance does", async () => {
		const router = visit("/signup", {
			signedIn: false,
			config: { passwordSignUp: false },
		});

		await at(router, "/login");
	});

	it.each([
		["/reset-password?token=abc", "Choose a new password"],
		["/reset-password", "This link has expired"],
		["/two-factor", "Two-factor code"],
		["/verify-email?email=ada%40example.com", "Check your email"],
		["/verify-email?verified=true", "Email verified"],
	])("shows %s", async (url, title) => {
		visit(url, { signedIn: false });

		expect(await heading(title)).toBeDefined();
	});

	it("has nothing to verify without a link or an address", async () => {
		const router = visit("/verify-email", { signedIn: false });

		await at(router, "/login");
	});
});

describe("consent", () => {
	const request =
		"/consent?client_id=app-1&redirect_uri=http%3A%2F%2F127.0.0.1%3A9999%2Fcallback&scope=openid";

	it("asks the signed-in user about the app", async () => {
		const router = visit(request);

		expect(await screen.findByText("Connect an app")).toBeDefined();
		expect(authClient.oauth2.publicClient).toHaveBeenCalled();
		expect(router.state.location.pathname).toBe("/consent");
	});

	it("sends a signed-out visitor to sign in", async () => {
		const router = visit(request, { signedIn: false });

		await at(router, "/login");
	});

	// Sign-in sends someone who has a session on to the dashboard.
	it.each([
		["without an app", "/consent"],
		[
			"with a redirect address that is not a URL",
			"/consent?client_id=app-1&redirect_uri=nope",
		],
	])("does not ask for consent %s", async (_, url) => {
		const router = visit(url);

		await at(router, "/dashboard");
		expect(authClient.oauth2.publicClient).not.toHaveBeenCalled();
	});
});
