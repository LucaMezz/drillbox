// @vitest-environment jsdom
import { act, cleanup, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ThemeProvider, useTheme } from "@/components/theme-provider";
import { renderApp } from "@/testing/render";

import { ThemeSync } from "./theme-sync";

vi.mock("@/utils/orpc", () => import("@/testing/orpc"));

beforeEach(() => {
	localStorage.clear();
	vi.stubGlobal("matchMedia", () => ({
		matches: false,
		addListener: () => {},
		removeListener: () => {},
	}));
});
afterEach(() => {
	cleanup();
	vi.unstubAllGlobals();
});

function Shown() {
	return <p>theme: {useTheme().theme}</p>;
}

describe("ThemeSync", () => {
	// Two tabs share the theme through storage. One that answers with the theme it last
	// read from the server starts the two changing it back and forth without end.
	it("leaves a theme chosen in another tab alone", async () => {
		renderApp(
			<ThemeProvider attribute="class" storageKey="theme">
				<ThemeSync />
				<Shown />
			</ThemeProvider>,
		);
		await screen.findByText("theme: dark");

		act(() => {
			localStorage.setItem("theme", "light");
			window.dispatchEvent(
				new StorageEvent("storage", { key: "theme", newValue: "light" }),
			);
		});

		await waitFor(() => expect(screen.getByText("theme: light")).toBeDefined());
		expect(localStorage.getItem("theme")).toBe("light");
	});
});
