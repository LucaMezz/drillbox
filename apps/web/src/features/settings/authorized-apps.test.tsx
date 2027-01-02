// @vitest-environment jsdom
import { cleanup, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { api } from "@/testing/orpc";
import { renderApp } from "@/testing/render";

import { AuthorizedApps } from "./authorized-apps";

vi.mock("@/utils/orpc", () => import("@/testing/orpc"));

afterEach(() => {
	cleanup();
	vi.clearAllMocks();
});

describe("AuthorizedApps", () => {
	it("says when no app signed in", async () => {
		renderApp(<AuthorizedApps />);

		expect(await screen.findByText("No apps have signed in.")).toBeDefined();
	});

	it("disconnects an app after confirmation", async () => {
		api.connectedApps.list.mockResolvedValueOnce([
			{
				clientId: "app-1",
				name: "Test app",
				scopes: ["profile:read"],
				connectedAt: new Date("2027-01-01T00:00:00Z"),
			},
		]);
		const { user } = renderApp(<AuthorizedApps />);

		await user.click(
			await screen.findByRole("button", { name: "Disconnect Test app" }),
		);
		expect(api.connectedApps.disconnect).not.toHaveBeenCalled();
		await user.click(
			within(await screen.findByRole("alertdialog")).getByRole("button", {
				name: "Disconnect",
			}),
		);

		expect(api.connectedApps.disconnect.mock.calls[0]?.[0]).toEqual({
			clientId: "app-1",
		});
	});
});
