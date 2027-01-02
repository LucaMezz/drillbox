// @vitest-environment jsdom
import { isRedirect } from "@tanstack/react-router";
import { afterEach, describe, expect, it, vi } from "vitest";

import { Route as Assistant } from "@/routes/_auth/settings/assistant";
import { Route as ConnectedApps } from "@/routes/_auth/settings/connected-apps";
import { Route as ForgotPassword } from "@/routes/_guest/forgot-password";
import { Route as Login } from "@/routes/_guest/login";
import { Route as SignUp } from "@/routes/_guest/signup";
import { Route as VerifyEmail } from "@/routes/_guest/verify-email";
import { authClient } from "@/testing/auth-client";
import { instanceConfig } from "@/testing/render";

import type { InstanceConfig } from "./instance";

vi.mock("@/lib/auth-client", () => import("@/testing/auth-client"));
vi.mock("@/utils/orpc", () => import("@/testing/orpc"));

afterEach(() => vi.clearAllMocks());

/** Where opening the page leads instead, or undefined when it opens. */
async function redirectOf(
	route: { options: { beforeLoad?: unknown } },
	{
		config = {},
		search = {},
	}: { config?: Partial<InstanceConfig>; search?: object } = {},
) {
	const beforeLoad = route.options.beforeLoad as (input: unknown) => unknown;
	try {
		await beforeLoad({ context: { config: instanceConfig(config) }, search });
	} catch (error) {
		if (isRedirect(error)) return error.options.to;
		throw error;
	}
}

const signedOut = () =>
	authClient.getSession.mockResolvedValueOnce({ data: null, error: null });

describe("pages for visitors", () => {
	it("sends someone who is signed in to the dashboard", async () => {
		await expect(redirectOf(Login)).resolves.toBe("/dashboard");
		await expect(redirectOf(SignUp)).resolves.toBe("/dashboard");
	});

	it("opens sign-in and sign-up for a visitor", async () => {
		signedOut();
		await expect(redirectOf(Login)).resolves.toBeUndefined();
		signedOut();
		await expect(redirectOf(SignUp)).resolves.toBeUndefined();
	});

	it("closes sign-up when the instance does not allow it", async () => {
		await expect(
			redirectOf(SignUp, { config: { passwordSignUp: false } }),
		).resolves.toBe("/login");
	});

	it("closes password reset without email or password login", async () => {
		await expect(redirectOf(ForgotPassword)).resolves.toBeUndefined();
		await expect(
			redirectOf(ForgotPassword, { config: { email: false } }),
		).resolves.toBe("/login");
		await expect(
			redirectOf(ForgotPassword, { config: { passwordLogin: false } }),
		).resolves.toBe("/login");
	});

	it("does not claim an email is verified when opened directly", async () => {
		await expect(redirectOf(VerifyEmail)).resolves.toBe("/login");
		await expect(
			redirectOf(VerifyEmail, { search: { verified: true } }),
		).resolves.toBeUndefined();
	});
});

describe("settings the instance can switch off", () => {
	it("closes connected apps without MCP", async () => {
		await expect(redirectOf(ConnectedApps)).resolves.toBeUndefined();
		await expect(
			redirectOf(ConnectedApps, { config: { mcp: false } }),
		).resolves.toBe("/settings/account");
	});

	it("closes the assistant page when nothing uses its tools", async () => {
		await expect(
			redirectOf(Assistant, { config: { assistant: false } }),
		).resolves.toBeUndefined();
		await expect(
			redirectOf(Assistant, { config: { assistant: false, mcp: false } }),
		).resolves.toBe("/settings/account");
	});
});
