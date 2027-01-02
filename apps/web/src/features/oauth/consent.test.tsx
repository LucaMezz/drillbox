// @vitest-environment jsdom
import { cleanup, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { authClient } from "@/testing/auth-client";
import { renderApp } from "@/testing/render";

import { Consent } from "./consent";

vi.mock("@/lib/auth-client", () => import("@/testing/auth-client"));

afterEach(() => {
	cleanup();
	vi.clearAllMocks();
});

const request = {
	clientId: "app-1",
	redirectUri: "http://127.0.0.1:9999/callback",
	scope: "offline_access profile:read preferences:write",
};

const button = (name: string) => screen.findByRole("button", { name });

describe("Consent", () => {
	it("says who asks and where the answer goes", async () => {
		renderApp(<Consent {...request} />);

		expect(await screen.findByText(/Test app/)).toBeDefined();
		expect(screen.getByText("127.0.0.1:9999")).toBeDefined();
	});

	it("offers only what was asked for, and allows what stays checked", async () => {
		const { user } = renderApp(<Consent {...request} />);
		expect(screen.queryByRole("checkbox", { name: "Read preferences" })).toBe(
			null,
		);

		await user.click(
			screen.getByRole("checkbox", { name: "Change preferences" }),
		);
		await user.click(await button("Allow"));

		expect(authClient.oauth2.consent).toHaveBeenCalledWith({
			accept: true,
			scope: "offline_access profile:read",
		});
	});

	it("cannot allow nothing", async () => {
		const { user } = renderApp(
			<Consent {...request} scope="profile:read offline_access" />,
		);

		await user.click(screen.getByRole("checkbox", { name: "Read profile" }));

		expect((await button("Allow")).hasAttribute("disabled")).toBe(true);
	});

	it("tells the app when the user refuses", async () => {
		const { user } = renderApp(<Consent {...request} />);

		await user.click(await button("Deny"));

		expect(authClient.oauth2.consent).toHaveBeenCalledWith({ accept: false });
	});
});
