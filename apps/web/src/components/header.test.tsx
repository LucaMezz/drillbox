// @vitest-environment jsdom
import { cleanup, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ThemeSync } from "@/features/settings/theme-sync";
import { authClient } from "@/testing/auth-client";
import { api, preferences } from "@/testing/orpc";
import { renderApp } from "@/testing/render";
import { navigate } from "@/testing/router";

import Header from "./header";

const { setTheme } = vi.hoisted(() => ({ setTheme: vi.fn() }));

vi.mock("@/lib/auth-client", () => import("@/testing/auth-client"));
vi.mock("@/utils/orpc", () => import("@/testing/orpc"));
vi.mock("@tanstack/react-router", () => import("@/testing/router"));
vi.mock("@/components/theme-provider", () => ({
	useTheme: () => ({ setTheme }),
}));

afterEach(() => {
	cleanup();
	vi.clearAllMocks();
});

describe("Header", () => {
	it("opens settings from the user menu", async () => {
		const { user } = renderApp(<Header />);

		await user.click(screen.getByRole("button", { name: "Ada" }));
		await user.click(await screen.findByRole("menuitem", { name: "Settings" }));

		expect(navigate).toHaveBeenCalledWith({ to: "/settings/account" });
	});

	it("signs out from the user menu", async () => {
		const { user } = renderApp(<Header />);

		await user.click(screen.getByRole("button", { name: "Ada" }));
		await user.click(await screen.findByRole("menuitem", { name: "Sign out" }));

		expect(authClient.signOut).toHaveBeenCalled();
	});
});

describe("ThemeSync", () => {
	it("applies the theme saved on the server", async () => {
		api.preferences.get.mockResolvedValueOnce({
			...preferences,
			theme: "light",
		});
		renderApp(<ThemeSync />);

		await waitFor(() => expect(setTheme).toHaveBeenCalledWith("light"));
	});
});
