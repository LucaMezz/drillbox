// @vitest-environment jsdom
import { cleanup, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { api, preferences } from "@/testing/orpc";
import { instanceConfig, renderApp } from "@/testing/render";

import { AssistantSettings } from "./assistant";
import { PreferencesSettings } from "./preferences";

const { setTheme } = vi.hoisted(() => ({ setTheme: vi.fn() }));

vi.mock("@/utils/orpc", () => import("@/testing/orpc"));
vi.mock("@/components/theme-provider", () => ({
	useTheme: () => ({ setTheme }),
}));

afterEach(() => {
	cleanup();
	vi.clearAllMocks();
});

const saved = () => api.preferences.update.mock.calls.map(([patch]) => patch);

describe("PreferencesSettings", () => {
	it("applies and saves the theme", async () => {
		const { user } = renderApp(<PreferencesSettings />);

		await user.selectOptions(await screen.findByLabelText("Theme"), "light");

		expect(setTheme).toHaveBeenCalledWith("light");
		await waitFor(() => expect(saved()).toEqual([{ theme: "light" }]));
	});

	it("saves each editor setting", async () => {
		const { user } = renderApp(<PreferencesSettings />);

		await user.selectOptions(await screen.findByLabelText("Font size"), "18");
		await user.selectOptions(screen.getByLabelText("Tab size"), "2");
		await user.selectOptions(screen.getByLabelText("Keymap"), "vim");
		await user.click(screen.getByRole("switch", { name: "Word wrap" }));

		await waitFor(() =>
			expect(saved()).toEqual([
				{ editor: { fontSize: 18 } },
				{ editor: { tabSize: 2 } },
				{ editor: { keymap: "vim" } },
				{ editor: { wordWrap: true } },
			]),
		);
	});

	it("goes back to the saved value when saving fails", async () => {
		api.preferences.update.mockRejectedValueOnce(new Error("offline"));
		const { user } = renderApp(<PreferencesSettings />);

		const tabSize = await screen.findByLabelText<HTMLSelectElement>("Tab size");
		await user.selectOptions(tabSize, "8");

		expect((await screen.findByRole("alert")).textContent).toContain(
			"could not be saved",
		);
		expect(tabSize.value).toBe("4");
	});

	it("offers to try again when preferences cannot be loaded", async () => {
		api.preferences.get.mockRejectedValueOnce(new Error("offline"));
		const { user } = renderApp(<PreferencesSettings />);

		await user.click(await screen.findByRole("button", { name: "Try again" }));

		expect(await screen.findByLabelText("Theme")).toBeDefined();
	});
});

describe("AssistantSettings", () => {
	it("turns the assistant off", async () => {
		const { user } = renderApp(<AssistantSettings config={instanceConfig()} />);

		await user.click(await screen.findByRole("switch", { name: "Assistant" }));

		await waitFor(() =>
			expect(saved()).toEqual([{ assistant: { enabled: false } }]),
		);
	});

	it("shows the tools of the server and saves a change to one tool", async () => {
		const { user } = renderApp(<AssistantSettings config={instanceConfig()} />);

		const read = await screen.findByLabelText<HTMLSelectElement>("Get profile");
		const write =
			screen.getByLabelText<HTMLSelectElement>("Update preferences");
		expect(screen.getByText("Change the user's preferences.")).toBeDefined();
		expect(read.value).toBe("allow");
		expect(write.value).toBe("confirm");

		await user.selectOptions(read, "off");

		await waitFor(() =>
			expect(saved()).toEqual([
				{ assistant: { tools: { get_profile: "off" } } },
			]),
		);
	});

	it("does not claim to limit connected apps, which have their own keys", async () => {
		renderApp(<AssistantSettings config={instanceConfig({ mcp: true })} />);

		expect(await screen.findByText("What the assistant may do.")).toBeDefined();
	});

	it("shows permissions the user has set", async () => {
		api.preferences.get.mockResolvedValueOnce({
			...preferences,
			assistant: {
				...preferences.assistant,
				tools: { update_preferences: "off" },
			},
		});
		renderApp(<AssistantSettings config={instanceConfig()} />);

		expect(
			(await screen.findByLabelText<HTMLSelectElement>("Update preferences"))
				.value,
		).toBe("off");
	});

	it("keeps only the tools, which connected apps use, without an assistant", async () => {
		renderApp(
			<AssistantSettings config={instanceConfig({ assistant: false })} />,
		);

		expect(await screen.findByLabelText("Get profile")).toBeDefined();
		expect(screen.queryByRole("switch", { name: "Assistant" })).toBeNull();
	});

	it("offers to try again when the tools cannot be loaded", async () => {
		api.assistant.tools.mockRejectedValueOnce(new Error("offline"));
		const { user } = renderApp(<AssistantSettings config={instanceConfig()} />);

		await user.click(await screen.findByRole("button", { name: "Try again" }));

		expect(await screen.findByLabelText("Get profile")).toBeDefined();
	});
});
