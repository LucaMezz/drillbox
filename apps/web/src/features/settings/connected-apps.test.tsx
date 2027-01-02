// @vitest-environment jsdom
import { cleanup, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { accessKey, api } from "@/testing/orpc";
import { renderApp } from "@/testing/render";

import { ConnectedAppsSettings } from "./connected-apps";

vi.mock("@/utils/orpc", () => import("@/testing/orpc"));

afterEach(() => {
	cleanup();
	vi.clearAllMocks();
	api.accessKeys.list.mockResolvedValue([]);
});

const button = (name: string | RegExp) => screen.findByRole("button", { name });

describe("ConnectedAppsSettings", () => {
	it("shows the address of the MCP server on this origin", () => {
		renderApp(<ConnectedAppsSettings appSignIn={false} />);

		expect(
			screen.getByLabelText<HTMLInputElement>("MCP server URL").value,
		).toBe(`${window.location.origin}/mcp`);
	});

	it("says when there are no keys", async () => {
		renderApp(<ConnectedAppsSettings appSignIn={false} />);

		expect(await screen.findByText("No access keys yet.")).toBeDefined();
	});

	it("creates a key and shows it once", async () => {
		const { user } = renderApp(<ConnectedAppsSettings appSignIn={false} />);

		await user.click(await button("Create access key"));
		const dialog = within(await screen.findByRole("dialog"));
		await user.type(dialog.getByLabelText("Name"), "Laptop");
		await user.selectOptions(dialog.getByLabelText("Access"), "full");
		await user.selectOptions(dialog.getByLabelText("Expires"), "30");
		await user.click(dialog.getByRole("button", { name: "Create key" }));

		expect(api.accessKeys.create.mock.calls[0]?.[0]).toEqual({
			name: "Laptop",
			permissions: {
				profile: ["read"],
				preferences: ["read", "write"],
				accessKeys: ["read"],
				docs: ["read"],
			},
			expiresInDays: 30,
		});
		expect(
			(await dialog.findByLabelText<HTMLInputElement>("Access key")).value,
		).toBe("dbx_secret-token");

		await user.click(dialog.getByRole("button", { name: "Done" }));
		await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
		await user.click(await button("Create access key"));
		expect(screen.queryByDisplayValue("dbx_secret-token")).toBeNull();
	});

	it("stays open while the key is made, so that its token is not lost", async () => {
		let finish = (_created: unknown) => {};
		api.accessKeys.create.mockReturnValueOnce(
			new Promise((resolve) => {
				finish = resolve;
			}),
		);
		const { user } = renderApp(<ConnectedAppsSettings appSignIn={false} />);
		await user.click(await button("Create access key"));
		const dialog = within(await screen.findByRole("dialog"));
		await user.type(dialog.getByLabelText("Name"), "Laptop");
		await user.click(dialog.getByRole("button", { name: "Create key" }));

		const cancel = dialog.getByRole<HTMLButtonElement>("button", {
			name: "Cancel",
		});
		await waitFor(() => expect(cancel.disabled).toBe(true));
		await user.keyboard("{Escape}");
		finish({ key: accessKey, token: "dbx_secret-token" });

		expect(await screen.findByDisplayValue("dbx_secret-token")).toBeDefined();
	});

	it("can create a key that never expires", async () => {
		const { user } = renderApp(<ConnectedAppsSettings appSignIn={false} />);

		await user.click(await button("Create access key"));
		const dialog = within(await screen.findByRole("dialog"));
		await user.type(dialog.getByLabelText("Name"), "Laptop");
		await user.selectOptions(dialog.getByLabelText("Expires"), "Never");
		await user.click(dialog.getByRole("button", { name: "Create key" }));

		expect(api.accessKeys.create.mock.calls[0]?.[0]).toEqual({
			name: "Laptop",
			permissions: {
				profile: ["read"],
				preferences: ["read"],
				accessKeys: ["read"],
				docs: ["read"],
			},
			expiresInDays: undefined,
		});
	});

	it("can choose permissions one by one", async () => {
		const { user } = renderApp(<ConnectedAppsSettings appSignIn={false} />);
		await user.click(await button("Create access key"));
		const dialog = within(await screen.findByRole("dialog"));
		await user.type(dialog.getByLabelText("Name"), "Laptop");
		await user.selectOptions(dialog.getByLabelText("Access"), "custom");

		await user.click(dialog.getByRole("button", { name: "Create key" }));
		expect(await dialog.findByText("Choose at least one")).toBeDefined();
		await user.click(
			dialog.getByRole("checkbox", { name: "Change preferences" }),
		);
		await user.click(dialog.getByRole("button", { name: "Create key" }));

		expect(api.accessKeys.create.mock.calls[0]?.[0]).toMatchObject({
			permissions: { preferences: ["write"] },
		});
	});

	it("revokes a key after confirmation", async () => {
		api.accessKeys.list.mockResolvedValue([accessKey]);
		const { user } = renderApp(<ConnectedAppsSettings appSignIn={false} />);

		await user.click(await button("Revoke Laptop"));
		expect(api.accessKeys.revoke).not.toHaveBeenCalled();
		await user.click(
			within(await screen.findByRole("alertdialog")).getByRole("button", {
				name: "Revoke",
			}),
		);

		expect(api.accessKeys.revoke.mock.calls[0]?.[0]).toEqual({ id: "key-1" });
	});

	it("marks an expired key", async () => {
		api.accessKeys.list.mockResolvedValue([
			{ ...accessKey, expiresAt: new Date("2020-01-01T00:00:00Z") },
		]);
		renderApp(<ConnectedAppsSettings appSignIn={false} />);

		expect(await screen.findByText("Expired")).toBeDefined();
	});
});
