// @vitest-environment jsdom
import { cleanup, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { authClient, failure, session } from "@/testing/auth-client";
import { instanceConfig, renderApp } from "@/testing/render";
import { navigate } from "@/testing/router";

import { AccountSettings } from "./account";

vi.mock("@/lib/auth-client", () => import("@/testing/auth-client"));
vi.mock("@tanstack/react-router", () => import("@/testing/router"));

const password = { id: "account-1", providerId: "credential" };
const authentik = { id: "account-2", providerId: "authentik" };
const origin = window.location.origin;

afterEach(() => {
	cleanup();
	vi.clearAllMocks();
	authClient.listAccounts.mockResolvedValue({ data: [], error: null });
});

function render(accounts: unknown[], config = instanceConfig()) {
	authClient.listAccounts.mockResolvedValue({ data: accounts, error: null });
	return renderApp(<AccountSettings config={config} user={session.user} />);
}

const button = (name: string | RegExp) => screen.findByRole("button", { name });
const inDialog = async () => within(await screen.findByRole("alertdialog"));

describe("name", () => {
	it("saves a new name", async () => {
		const { user } = render([password]);

		await user.clear(screen.getByLabelText("Name"));
		await user.type(screen.getByLabelText("Name"), "Ada Lovelace");
		await user.click(await button("Save name"));

		expect(authClient.updateUser).toHaveBeenCalledWith({
			name: "Ada Lovelace",
		});
		expect(await screen.findByText("Name saved.")).toBeDefined();
	});
});

describe("email", () => {
	it("asks to confirm a new address by email", async () => {
		const { user } = render([password]);

		await user.type(screen.getByLabelText("New email"), "new@example.com");
		await user.click(await button("Change email"));

		expect(authClient.changeEmail).toHaveBeenCalledWith({
			newEmail: "new@example.com",
			callbackURL: `${origin}/settings/account?emailChange=true`,
		});
		expect(
			await screen.findByText(/Open the link we sent to finish/),
		).toBeDefined();
	});

	it("cannot be changed on a server that sends no email", () => {
		render([password], instanceConfig({ email: false }));

		expect(screen.getByText("ada@example.com")).toBeDefined();
		expect(screen.queryByLabelText("New email")).toBeNull();
	});
});

describe("coming back from a link that failed", () => {
	it("explains an email change, and not a provider", () => {
		renderApp(
			<AccountSettings
				config={instanceConfig()}
				user={session.user}
				failure={{ flow: "emailChange", message: "That link has expired." }}
			/>,
		);

		expect(screen.getByRole("alert").textContent).toBe(
			"That link has expired.",
		);
	});

	it("explains a provider that could not be linked", () => {
		renderApp(
			<AccountSettings
				config={instanceConfig()}
				user={session.user}
				failure={{ flow: "link", message: "Not linked." }}
			/>,
		);

		expect(screen.getByRole("alert").textContent).toBe("Not linked.");
	});
});

describe("sign-in methods", () => {
	const config = instanceConfig({
		ssoProviders: [{ id: "authentik", name: "Authentik" }],
	});

	it("links a provider", async () => {
		const { user } = render([password], config);

		await user.click(await button("Link Authentik"));

		expect(authClient.linkSocial).toHaveBeenCalledWith({
			provider: "authentik",
			callbackURL: `${origin}/settings/account`,
			errorCallbackURL: `${origin}/settings/account?linkFailed=true`,
		});
	});

	it("unlinks a provider after confirmation", async () => {
		const { user } = render([password, authentik], config);

		await user.click(await button("Unlink Authentik"));
		expect(authClient.unlinkAccount).not.toHaveBeenCalled();
		await user.click(
			(await inDialog()).getByRole("button", { name: "Unlink" }),
		);

		expect(authClient.unlinkAccount).toHaveBeenCalledWith({
			accountId: "account-2",
		});
	});

	it("explains why the server refused to unlink", async () => {
		authClient.unlinkAccount.mockResolvedValueOnce(
			failure("NO_SIGN_IN_METHOD_LEFT", 400),
		);
		const { user } = render([password, authentik], config);

		await user.click(await button("Unlink Authentik"));
		const dialog = await inDialog();
		await user.click(dialog.getByRole("button", { name: "Unlink" }));

		expect((await dialog.findByRole("alert")).textContent).toBe(
			"You could not sign in without this one. Add another way to sign in first.",
		);
	});

	it("keeps the only way to sign in", async () => {
		render([authentik], config);

		expect(await screen.findByText("Authentik")).toBeDefined();
		expect(
			screen.queryByRole("button", { name: "Unlink Authentik" }),
		).toBeNull();
	});

	it("offers to try again when they cannot be loaded", async () => {
		authClient.listAccounts.mockResolvedValue(failure("BROKEN", 500));
		renderApp(<AccountSettings config={config} user={session.user} />);

		expect(await button("Try again")).toBeDefined();
	});
});

describe("delete account", () => {
	it("needs the password", async () => {
		const { user } = render([password]);

		await user.click(await button("Delete account"));
		const dialog = await inDialog();
		await user.click(dialog.getByRole("button", { name: "Delete account" }));
		expect(authClient.deleteUser).not.toHaveBeenCalled();

		await user.type(dialog.getByLabelText("Password"), "correct-horse");
		await user.click(dialog.getByRole("button", { name: "Delete account" }));

		expect(authClient.deleteUser).toHaveBeenCalledWith({
			password: "correct-horse",
		});
		expect(navigate).toHaveBeenCalledWith({ to: "/login" });
	});

	it("needs the email address from someone without a password", async () => {
		const { user } = render([authentik]);

		await user.click(await button("Delete account"));
		const dialog = await inDialog();
		await user.type(
			dialog.getByLabelText("Your email address"),
			"ada@example.com",
		);
		await user.click(dialog.getByRole("button", { name: "Delete account" }));

		expect(authClient.deleteUser).toHaveBeenCalledWith({});
	});

	it("shows why it was refused", async () => {
		authClient.deleteUser.mockResolvedValueOnce(failure("INVALID_PASSWORD"));
		const { user } = render([password]);

		await user.click(await button("Delete account"));
		const dialog = await inDialog();
		await user.type(dialog.getByLabelText("Password"), "wrong");
		await user.click(dialog.getByRole("button", { name: "Delete account" }));

		expect((await dialog.findByRole("alert")).textContent).toBe(
			"That password is incorrect.",
		);
		expect(navigate).not.toHaveBeenCalled();
	});

	it("is hidden when the instance does not allow it", async () => {
		render([password], instanceConfig({ accountDeletion: false }));

		await screen.findByText("Password");
		expect(screen.queryByRole("button", { name: "Delete account" })).toBeNull();
	});
});
