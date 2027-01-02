// @vitest-environment jsdom
import { cleanup, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { authClient, failure, session } from "@/testing/auth-client";
import { instanceConfig, renderApp } from "@/testing/render";

import { SecuritySettings } from "./security";

vi.mock("@/lib/auth-client", () => import("@/testing/auth-client"));
vi.mock("@tanstack/react-router", () => import("@/testing/router"));

const password = { id: "account-1", providerId: "credential" };
const authentik = { id: "account-2", providerId: "authentik" };
const firefox =
	"Mozilla/5.0 (X11; Linux x86_64; rv:140.0) Gecko/20100101 Firefox/140.0";
const sessions = [
	{
		id: "session-1",
		token: "token-1",
		userAgent: firefox,
		ipAddress: "10.0.0.2",
		updatedAt: new Date("2027-01-02T10:00:00Z"),
	},
	{
		id: "session-2",
		token: "token-2",
		userAgent: "curl",
		ipAddress: "",
		updatedAt: new Date("2027-01-01T10:00:00Z"),
	},
];

afterEach(() => {
	cleanup();
	vi.clearAllMocks();
});

function render({
	accounts = [password] as unknown[],
	config = instanceConfig(),
	twoFactorEnabled = false,
} = {}) {
	authClient.listAccounts.mockResolvedValue({ data: accounts, error: null });
	authClient.listSessions.mockResolvedValue({ data: sessions, error: null });
	return renderApp(
		<SecuritySettings
			config={config}
			user={{ ...session.user, twoFactorEnabled }}
			currentSessionId="session-1"
		/>,
	);
}

const button = (name: string | RegExp) => screen.findByRole("button", { name });
const dialog = async () => within(await screen.findByRole("dialog"));

describe("password", () => {
	it("changes the password and signs out other devices", async () => {
		const { user } = render();

		await user.type(
			await screen.findByLabelText("Current password"),
			"old-password",
		);
		await user.type(screen.getByLabelText("New password"), "correct-horse");
		await user.type(screen.getByLabelText("Confirm password"), "correct-horse");
		await user.click(await button("Change password"));

		expect(authClient.changePassword).toHaveBeenCalledWith({
			currentPassword: "old-password",
			newPassword: "correct-horse",
			revokeOtherSessions: true,
		});
		expect(await screen.findByText(/Password changed/)).toBeDefined();
	});

	it("lets someone without one set it by email", async () => {
		const { user } = render({ accounts: [authentik] });

		await user.click(await button("Email me a link"));

		expect(authClient.requestPasswordReset).toHaveBeenCalledWith({
			email: "ada@example.com",
			redirectTo: `${window.location.origin}/reset-password`,
		});
	});

	it("is hidden with two-factor when password login is off", async () => {
		render({ config: instanceConfig({ passwordLogin: false }) });

		await screen.findByText("Firefox on Linux");
		expect(screen.queryByLabelText("Current password")).toBeNull();
		expect(
			screen.queryByRole("button", { name: "Set up two-factor" }),
		).toBeNull();
	});
});

describe("two-factor", () => {
	it("is set up with the password, then a code, and shows the recovery codes", async () => {
		authClient.twoFactor.enable.mockResolvedValueOnce({
			data: {
				method: "totp",
				totpURI: "otpauth://totp/drillbox:ada?secret=JBSWY3DP&issuer=drillbox",
				backupCodes: ["aaaaa-bbbbb", "ccccc-ddddd"],
			},
			error: null,
		});
		const { user } = render();

		await user.click(await button("Set up two-factor"));
		const view = await dialog();
		await user.type(view.getByLabelText("Password"), "correct-horse");
		await user.click(view.getByRole("button", { name: "Continue" }));

		expect(authClient.twoFactor.enable).toHaveBeenCalledWith({
			password: "correct-horse",
		});
		expect(await view.findByText("JBSWY3DP")).toBeDefined();
		expect(view.queryByText("aaaaa-bbbbb")).toBeNull();

		await user.type(view.getByLabelText("Code"), "123456");
		await user.click(view.getByRole("button", { name: "Turn on" }));

		expect(authClient.twoFactor.verifyTotp).toHaveBeenCalledWith({
			code: "123456",
		});
		expect(await view.findByText("aaaaa-bbbbb")).toBeDefined();
		// The server replaces the session, so the list has to follow.
		await waitFor(() =>
			expect(authClient.listSessions).toHaveBeenCalledTimes(2),
		);
	});

	it("shows a wrong password", async () => {
		authClient.twoFactor.enable.mockResolvedValueOnce(
			failure("INVALID_PASSWORD"),
		);
		const { user } = render();

		await user.click(await button("Set up two-factor"));
		const view = await dialog();
		await user.type(view.getByLabelText("Password"), "wrong");
		await user.click(view.getByRole("button", { name: "Continue" }));

		expect((await view.findByRole("alert")).textContent).toBe(
			"That password is incorrect.",
		);
	});

	it("is turned off with the password", async () => {
		const { user } = render({ twoFactorEnabled: true });

		await user.click(await button("Turn off"));
		const view = await dialog();
		await user.type(view.getByLabelText("Password"), "correct-horse");
		await user.click(view.getByRole("button", { name: "Turn off" }));

		expect(authClient.twoFactor.disable).toHaveBeenCalledWith({
			password: "correct-horse",
		});
		// The server replaces the session, so the list has to follow.
		await waitFor(() =>
			expect(authClient.listSessions).toHaveBeenCalledTimes(2),
		);
	});

	it("replaces the recovery codes", async () => {
		authClient.twoFactor.generateBackupCodes.mockResolvedValueOnce({
			data: { status: true, backupCodes: ["eeeee-fffff"] },
			error: null,
		});
		const { user } = render({ twoFactorEnabled: true });

		await user.click(await button("New recovery codes"));
		const view = await dialog();
		await user.type(view.getByLabelText("Password"), "correct-horse");
		await user.click(view.getByRole("button", { name: "Create codes" }));

		expect(await view.findByText("eeeee-fffff")).toBeDefined();
	});
});

describe("sessions", () => {
	it("marks this device and signs out another after confirmation", async () => {
		const { user } = render();

		expect(await screen.findByText("This device")).toBeDefined();
		await user.click(await button("Sign out Unknown device"));
		expect(authClient.revokeSession).not.toHaveBeenCalled();
		await user.click(
			within(await screen.findByRole("alertdialog")).getByRole("button", {
				name: "Sign out",
			}),
		);

		expect(authClient.revokeSession).toHaveBeenCalledWith({ token: "token-2" });
	});

	it("signs out every other device", async () => {
		const { user } = render();

		await user.click(await button("Sign out other devices"));
		await user.click(
			within(await screen.findByRole("alertdialog")).getByRole("button", {
				name: "Sign out",
			}),
		);

		expect(authClient.revokeOtherSessions).toHaveBeenCalled();
	});
});
