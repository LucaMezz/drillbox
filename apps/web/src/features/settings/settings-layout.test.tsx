// @vitest-environment jsdom
import { cleanup, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { authClient } from "@/testing/auth-client";
import { instanceConfig, renderApp } from "@/testing/render";
import { navigate } from "@/testing/router";

import { SettingsLayout } from "./settings-layout";

vi.mock("@/lib/auth-client", () => import("@/testing/auth-client"));
vi.mock("@tanstack/react-router", () => import("@/testing/router"));

afterEach(() => {
	cleanup();
	vi.clearAllMocks();
});

describe("SettingsLayout", () => {
	it("links to every section", () => {
		renderApp(<SettingsLayout config={instanceConfig()}>page</SettingsLayout>);

		expect(
			screen
				.getAllByRole("link")
				.map((link) => link.getAttribute("href"))
				.filter((href) => href?.startsWith("/settings")),
		).toEqual([
			"/settings/account",
			"/settings/security",
			"/settings/preferences",
			"/settings/assistant",
			"/settings/connected-apps",
		]);
	});

	it("hides what the instance switched off", () => {
		renderApp(
			<SettingsLayout config={instanceConfig({ mcp: false, assistant: false })}>
				page
			</SettingsLayout>,
		);

		expect(screen.queryByRole("link", { name: "Assistant" })).toBeNull();
		expect(screen.queryByRole("link", { name: "Connected apps" })).toBeNull();
	});

	it("signs out and forgets the user's data", async () => {
		const { user, queryClient } = renderApp(
			<SettingsLayout config={instanceConfig()}>page</SettingsLayout>,
		);
		queryClient.setQueryData(["private"], "data");
		queryClient.getMutationCache().build(queryClient, {});

		await user.click(screen.getByRole("button", { name: "Sign out" }));

		expect(authClient.signOut).toHaveBeenCalled();
		expect(navigate).toHaveBeenCalledWith({ to: "/login" });
		expect(queryClient.getQueryData(["private"])).toBeUndefined();
		expect(queryClient.getMutationCache().getAll()).toEqual([]);
	});

	it("opens the menu on a small screen", async () => {
		const { user } = renderApp(
			<SettingsLayout config={instanceConfig()}>page</SettingsLayout>,
		);
		const menu = screen.getByRole("button", { name: "Menu" });

		expect(menu.getAttribute("aria-expanded")).toBe("false");
		await user.click(menu);

		expect(menu.getAttribute("aria-expanded")).toBe("true");
	});
});
