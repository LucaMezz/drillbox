// @vitest-environment jsdom
import { cleanup, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { authClient } from "@/testing/auth-client";
import { instanceConfig, renderApp } from "@/testing/render";
import { navigate } from "@/testing/router";

import { SettingsLayout } from "./settings-layout";

vi.mock("@/lib/auth-client", () => import("@/testing/auth-client"));
vi.mock("@tanstack/react-router", () => import("@/testing/router"));

function setWidth(width: number) {
	vi.stubGlobal("innerWidth", width);
	vi.stubGlobal("matchMedia", () => ({
		addEventListener: () => {},
		removeEventListener: () => {},
	}));
}

beforeEach(() => setWidth(1280));

afterEach(() => {
	vi.unstubAllGlobals();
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

	it("keeps the links behind a button on a small screen", async () => {
		setWidth(375);
		const { user } = renderApp(
			<SettingsLayout config={instanceConfig()}>page</SettingsLayout>,
		);
		expect(screen.queryByRole("link", { name: "Security" })).toBeNull();

		await user.click(screen.getByRole("button", { name: "Toggle Sidebar" }));
		const menu = await screen.findByRole("dialog");
		await user.click(within(menu).getByRole("link", { name: "Security" }));

		await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
	});
});
