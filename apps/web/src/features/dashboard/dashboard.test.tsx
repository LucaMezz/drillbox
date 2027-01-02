// @vitest-environment jsdom
import { cleanup, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { api } from "@/testing/orpc";
import { renderApp } from "@/testing/render";

import { Dashboard } from "./dashboard";

vi.mock("@/utils/orpc", () => import("@/testing/orpc"));

afterEach(() => {
	cleanup();
	vi.clearAllMocks();
});

describe("Dashboard", () => {
	it("shows that it is loading, then the answer", async () => {
		renderApp(<Dashboard name="Ada" />);

		expect(screen.getByRole("status", { name: "Loading" })).toBeDefined();
		expect(await screen.findByText("API: This is private")).toBeDefined();
	});

	it("offers to try again when the server fails", async () => {
		api.privateData.mockRejectedValueOnce(new Error("offline"));
		const { user } = renderApp(<Dashboard name="Ada" />);

		await user.click(await screen.findByRole("button", { name: "Try again" }));

		expect(await screen.findByText("API: This is private")).toBeDefined();
	});
});
