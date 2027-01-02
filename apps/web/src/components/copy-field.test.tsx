// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { CopyField } from "./copy-field";

afterEach(() => {
	cleanup();
	vi.restoreAllMocks();
});

function setUp() {
	// `setup` installs a clipboard, so it comes before the spies on it.
	const user = userEvent.setup();
	render(<CopyField label="Server URL" value="https://drill.example/mcp" />);
	const input = screen.getByLabelText<HTMLInputElement>("Server URL");
	return { user, input };
}

describe("CopyField", () => {
	it("selects the whole value on focus", async () => {
		const { user, input } = setUp();

		await user.click(input);

		expect(input.selectionStart).toBe(0);
		expect(input.selectionEnd).toBe(input.value.length);
	});

	it("copies the value and says so", async () => {
		const { user } = setUp();

		await user.click(screen.getByRole("button", { name: "Copy" }));

		expect(screen.getByRole("button", { name: "Copied" })).toBeDefined();
		await expect(navigator.clipboard.readText()).resolves.toBe(
			"https://drill.example/mcp",
		);
	});

	it("asks the user to copy by hand when the browser blocks it", async () => {
		const { user } = setUp();
		vi.spyOn(navigator.clipboard, "writeText").mockRejectedValue(
			new Error("denied"),
		);
		document.execCommand = vi.fn(() => false);

		await user.click(screen.getByRole("button", { name: "Copy" }));

		expect(
			screen.getByRole("button", { name: "Select and copy" }),
		).toBeDefined();
	});
});
