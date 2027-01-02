// @vitest-environment jsdom
import { cleanup, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { authClient, failure } from "@/testing/auth-client";
import { instanceConfig, renderApp } from "@/testing/render";
import { navigate } from "@/testing/router";

import { ForgotPassword } from "./forgot-password";
import { ResetPassword } from "./reset-password";
import { SignIn } from "./sign-in";
import { SignUp } from "./sign-up";
import { TwoFactor } from "./two-factor";
import { VerifyEmail } from "./verify-email";

vi.mock("@/lib/auth-client", () => import("@/testing/auth-client"));
vi.mock("@tanstack/react-router", () => import("@/testing/router"));

afterEach(() => {
	cleanup();
	vi.clearAllMocks();
});

const button = (name: string | RegExp) => screen.getByRole("button", { name });
const origin = window.location.origin;

describe("SignIn", () => {
	async function submit(config = instanceConfig()) {
		const { user } = renderApp(<SignIn config={config} />);
		await user.type(screen.getByLabelText("Email"), "ada@example.com");
		await user.type(screen.getByLabelText("Password"), "correct-horse");
		await user.click(button("Sign in"));
	}

	it("rejects an invalid email without calling the server", async () => {
		const { user } = renderApp(<SignIn config={instanceConfig()} />);

		await user.type(screen.getByLabelText("Email"), "ada");
		await user.click(button("Sign in"));

		expect(
			await screen.findByText("Enter a valid email address"),
		).toBeDefined();
		expect(authClient.signIn.email).not.toHaveBeenCalled();
	});

	it("signs in and opens the dashboard", async () => {
		await submit();

		expect(authClient.signIn.email).toHaveBeenCalledWith({
			email: "ada@example.com",
			password: "correct-horse",
		});
		expect(navigate).toHaveBeenCalledWith({ to: "/dashboard" });
	});

	it("asks for the second factor when the account has one", async () => {
		authClient.signIn.email.mockResolvedValueOnce({
			data: { twoFactorRedirect: true, twoFactorMethods: ["totp"] },
			error: null,
		});

		await submit();

		expect(navigate).toHaveBeenCalledWith({ to: "/two-factor" });
	});

	it("shows why signing in failed", async () => {
		authClient.signIn.email.mockResolvedValueOnce(
			failure("INVALID_EMAIL_OR_PASSWORD", 401),
		);

		await submit();

		expect((await screen.findByRole("alert")).textContent).toBe(
			"Email or password is incorrect.",
		);
		expect(navigate).not.toHaveBeenCalled();
	});

	it("sends an unverified account to the verification page", async () => {
		authClient.signIn.email.mockResolvedValueOnce(
			failure("EMAIL_NOT_VERIFIED", 403),
		);

		await submit();

		expect(navigate).toHaveBeenCalledWith({
			to: "/verify-email",
			search: { email: "ada@example.com" },
		});
	});

	it("starts single sign-on with the chosen provider", async () => {
		const { user } = renderApp(
			<SignIn
				config={instanceConfig({
					ssoProviders: [{ id: "authentik", name: "Authentik" }],
				})}
			/>,
		);

		await user.click(button("Continue with Authentik"));

		expect(authClient.signIn.social).toHaveBeenCalledWith({
			provider: "authentik",
			callbackURL: `${origin}/dashboard`,
			errorCallbackURL: `${origin}/login`,
		});
	});

	it("offers only single sign-on when password login is off", () => {
		renderApp(
			<SignIn
				config={instanceConfig({
					passwordLogin: false,
					passwordSignUp: false,
					ssoProviders: [{ id: "authentik", name: "Authentik" }],
				})}
			/>,
		);

		expect(button("Continue with Authentik")).toBeDefined();
		expect(screen.queryByLabelText("Password")).toBeNull();
		expect(screen.queryByText("or")).toBeNull();
		expect(screen.queryByRole("link", { name: "Forgot password?" })).toBeNull();
	});

	it("hides sign-up and password reset when the instance has neither", () => {
		renderApp(
			<SignIn
				config={instanceConfig({ passwordSignUp: false, email: false })}
			/>,
		);

		expect(
			screen.queryByRole("link", { name: "Create an account" }),
		).toBeNull();
		expect(screen.queryByRole("link", { name: "Forgot password?" })).toBeNull();
	});

	it("explains a failed single sign-on", () => {
		renderApp(
			<SignIn config={instanceConfig()} ssoError="signup_not_allowed" />,
		);

		expect(screen.getByRole("alert").textContent).toBe(
			"This server does not accept new accounts for you.",
		);
	});
});

describe("what signing in leaves in memory", () => {
	async function fill(labels: Record<string, string>, submit: string) {
		const user = userEvent.setup();
		for (const [label, value] of Object.entries(labels)) {
			await user.type(screen.getByLabelText(label), value);
		}
		await user.click(button(submit));
	}

	it.each([
		[
			"sign-in",
			<SignIn key="sign-in" config={instanceConfig()} />,
			{ Email: "ada@example.com", Password: "correct-horse" },
			"Sign in",
		],
		[
			"sign-up",
			<SignUp key="sign-up" config={instanceConfig()} />,
			{ Name: "Ada", Email: "ada@example.com", Password: "correct-horse" },
			"Create account",
		],
		[
			"the second factor",
			<TwoFactor key="2fa" />,
			{ Code: "123456" },
			"Verify",
		],
	])("is nothing after %s", async (_step, view, labels, submit) => {
		const { queryClient } = renderApp(view);
		queryClient.setQueryData(["private"], "the last user's");

		await fill(labels, submit);

		await waitFor(() => expect(navigate).toHaveBeenCalled());
		expect(queryClient.getQueryData(["private"])).toBeUndefined();
		expect(queryClient.getMutationCache().getAll()).toEqual([]);
	});
});

describe("signing in for a connected app", () => {
	const query = "?client_id=app-1&sig=abc";
	afterEach(() => window.history.replaceState(null, "", "/"));

	async function signIn() {
		window.history.replaceState(null, "", `/login${query}`);
		const { user } = renderApp(<SignIn config={instanceConfig()} />);
		await user.type(screen.getByLabelText("Email"), "ada@example.com");
		await user.type(screen.getByLabelText("Password"), "correct-horse");
		await user.click(button("Sign in"));
	}

	it("leaves the way to the app to Better Auth", async () => {
		authClient.signIn.email.mockResolvedValueOnce({
			data: { redirect: true, url: `${origin}/consent${query}` },
			error: null,
		});

		await signIn();

		await waitFor(() => expect(authClient.signIn.email).toHaveBeenCalled());
		expect(navigate).not.toHaveBeenCalled();
	});

	it("keeps the request while asking for the second factor", async () => {
		authClient.signIn.email.mockResolvedValueOnce({
			data: { twoFactorRedirect: true },
			error: null,
		});

		await signIn();

		await waitFor(() =>
			expect(navigate).toHaveBeenCalledWith({
				to: "/two-factor",
				search: true,
			}),
		);
	});

	it("comes back to the request after single sign-on", async () => {
		window.history.replaceState(null, "", `/login${query}`);
		const config = instanceConfig({
			ssoProviders: [{ id: "home", name: "Home" }],
		});
		const { user } = renderApp(<SignIn config={config} />);

		await user.click(button(/Home/));

		await waitFor(() =>
			expect(authClient.signIn.social).toHaveBeenCalledWith(
				expect.objectContaining({
					callbackURL: `${origin}/api/auth/oauth2/authorize${query}`,
				}),
			),
		);
	});
});

describe("SignUp", () => {
	async function submit(config = instanceConfig(), password = "correct-horse") {
		const { user } = renderApp(<SignUp config={config} />);
		await user.type(screen.getByLabelText("Name"), "Ada");
		await user.type(screen.getByLabelText("Email"), "ada@example.com");
		await user.type(screen.getByLabelText("Password"), password);
		await user.click(button("Create account"));
	}

	it("applies the instance's minimum password length", async () => {
		await submit(instanceConfig({ minPasswordLength: 16 }));

		expect(await screen.findByText("Use at least 16 characters")).toBeDefined();
		expect(authClient.signUp.email).not.toHaveBeenCalled();
	});

	it("creates the account and opens the dashboard", async () => {
		await submit();

		expect(authClient.signUp.email).toHaveBeenCalledWith({
			name: "Ada",
			email: "ada@example.com",
			password: "correct-horse",
			callbackURL: `${origin}/verify-email?verified=true`,
		});
		expect(navigate).toHaveBeenCalledWith({ to: "/dashboard" });
	});

	it("asks to check the inbox when the email must be verified", async () => {
		authClient.signUp.email.mockResolvedValueOnce({
			data: { token: null },
			error: null,
		});

		await submit();

		expect(navigate).toHaveBeenCalledWith({
			to: "/verify-email",
			search: { email: "ada@example.com" },
		});
	});
});

describe("ForgotPassword", () => {
	it("confirms without revealing whether the account exists", async () => {
		const { user } = renderApp(<ForgotPassword />);

		await user.type(screen.getByLabelText("Email"), "ada@example.com");
		await user.click(button("Send reset link"));

		expect(authClient.requestPasswordReset).toHaveBeenCalledWith({
			email: "ada@example.com",
			redirectTo: `${origin}/reset-password`,
		});
		expect(
			await screen.findByText(/If ada@example.com has an account/),
		).toBeDefined();
	});
});

describe("ResetPassword", () => {
	it("needs both passwords to match", async () => {
		const { user } = renderApp(
			<ResetPassword config={instanceConfig()} token="reset-1" />,
		);

		await user.type(screen.getByLabelText("New password"), "correct-horse");
		await user.type(screen.getByLabelText("Confirm password"), "battery");
		await user.click(button("Update password"));

		expect(await screen.findByText("The passwords do not match")).toBeDefined();
		expect(authClient.resetPassword).not.toHaveBeenCalled();
	});

	it("sets the password and returns to sign-in", async () => {
		const { user } = renderApp(
			<ResetPassword config={instanceConfig()} token="reset-1" />,
		);

		await user.type(screen.getByLabelText("New password"), "correct-horse");
		await user.type(screen.getByLabelText("Confirm password"), "correct-horse");
		await user.click(button("Update password"));

		expect(authClient.resetPassword).toHaveBeenCalledWith({
			newPassword: "correct-horse",
			token: "reset-1",
		});
		expect(navigate).toHaveBeenCalledWith({ to: "/login" });
	});

	it("offers a new link when this one has expired", () => {
		renderApp(<ResetPassword config={instanceConfig()} />);

		expect(
			screen.getByRole("heading", { name: "This link has expired" }),
		).toBeDefined();
		expect(
			screen
				.getByRole("link", { name: "Send a new link" })
				.getAttribute("href"),
		).toBe("/forgot-password");
	});
});

describe("VerifyEmail", () => {
	it("sends the email again", async () => {
		const { user } = renderApp(<VerifyEmail email="ada@example.com" />);

		await user.click(button("Resend email"));

		expect(authClient.sendVerificationEmail).toHaveBeenCalledWith({
			email: "ada@example.com",
			callbackURL: `${origin}/verify-email?verified=true`,
		});
		expect(await screen.findByText("Email sent again.")).toBeDefined();
	});

	it("confirms a verified address", () => {
		renderApp(<VerifyEmail verified />);

		expect(
			screen.getByRole("heading", { name: "Email verified" }),
		).toBeDefined();
	});

	it("reports an expired link even if the address says verified", () => {
		renderApp(<VerifyEmail verified error="TOKEN_EXPIRED" />);

		expect(
			screen.getByRole("heading", { name: "This link has expired" }),
		).toBeDefined();
	});
});

describe("TwoFactor", () => {
	it("verifies the code from the authenticator app", async () => {
		const { user } = renderApp(<TwoFactor />);

		await user.type(screen.getByLabelText("Code"), "123456");
		await user.click(
			screen.getByRole("checkbox", { name: /Trust this device/ }),
		);
		await user.click(button("Verify"));

		expect(authClient.twoFactor.verifyTotp).toHaveBeenCalledWith({
			code: "123456",
			trustDevice: true,
		});
		expect(navigate).toHaveBeenCalledWith({ to: "/dashboard" });
	});

	it("accepts a recovery code instead", async () => {
		const { user } = renderApp(<TwoFactor />);

		await user.click(button("Use a recovery code"));
		await user.type(screen.getByLabelText("Recovery code"), "abcde-fghij");
		await user.click(button("Verify"));

		expect(authClient.twoFactor.verifyBackupCode).toHaveBeenCalledWith({
			code: "abcde-fghij",
			trustDevice: false,
		});
	});

	it("shows why the code was refused", async () => {
		authClient.twoFactor.verifyTotp.mockResolvedValueOnce(
			failure("INVALID_CODE", 401),
		);
		const { user } = renderApp(<TwoFactor />);

		await user.type(screen.getByLabelText("Code"), "000000");
		await user.click(button("Verify"));

		expect((await screen.findByRole("alert")).textContent).toContain(
			"That code is not valid.",
		);
	});
});
