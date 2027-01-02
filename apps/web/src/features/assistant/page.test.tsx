// @vitest-environment jsdom
import { cleanup, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { renderApp } from "@/testing/render";
import { navigate } from "@/testing/router";

import { AssistantPage } from "./page";
import { AssistantProvider, useAssistant } from "./state";

vi.mock("@/utils/orpc", () => import("@/testing/orpc"));
vi.mock("@tanstack/react-router", () => import("@/testing/router"));

afterEach(() => {
	cleanup();
	vi.clearAllMocks();
});

function PanelState() {
	return <p>{useAssistant().open ? "panel open" : "panel closed"}</p>;
}

function setUp() {
	return renderApp(
		<AssistantProvider configured>
			<AssistantPage />
			<PanelState />
		</AssistantProvider>,
	);
}

describe("the full page chat", () => {
	it("goes back to the side panel", async () => {
		const { user } = setUp();

		await user.click(screen.getByRole("button", { name: "Side panel" }));

		expect(screen.getByText("panel open")).toBeDefined();
		expect(navigate).toHaveBeenCalledWith({ to: "/dashboard" });
	});

	it("closes to the dashboard", async () => {
		const { user } = setUp();

		await user.click(screen.getByRole("button", { name: "Close chat" }));

		expect(screen.getByText("panel closed")).toBeDefined();
		expect(navigate).toHaveBeenCalledWith({ to: "/dashboard" });
	});
});
