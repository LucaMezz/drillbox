// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import SignInForm from "./sign-in-form";
import SignUpForm from "./sign-up-form";

const { signIn, signUp, navigate } = vi.hoisted(() => ({
	signIn: vi.fn(),
	signUp: vi.fn(),
	navigate: vi.fn(),
}));

vi.mock("@/lib/auth-client", () => ({
	authClient: {
		useSession: () => ({ isPending: false }),
		signIn: { email: signIn },
		signUp: { email: signUp },
	},
}));
vi.mock("@tanstack/react-router", () => ({ useNavigate: () => navigate }));

afterEach(() => {
	cleanup();
	vi.clearAllMocks();
});

describe("SignInForm", () => {
	it("shows validation errors and does not sign in", async () => {
		const user = userEvent.setup();
		render(<SignInForm onSwitchToSignUp={() => {}} />);

		await user.click(screen.getByRole("button", { name: "Sign In" }));

		expect(await screen.findByText("Invalid email address")).toBeDefined();
		expect(signIn).not.toHaveBeenCalled();
	});

	it("signs in with the entered credentials", async () => {
		const user = userEvent.setup();
		render(<SignInForm onSwitchToSignUp={() => {}} />);

		await user.type(screen.getByLabelText("Email"), "ada@example.com");
		await user.type(screen.getByLabelText("Password"), "correct-horse");
		await user.click(screen.getByRole("button", { name: "Sign In" }));

		expect(signIn).toHaveBeenCalledWith(
			{ email: "ada@example.com", password: "correct-horse" },
			expect.anything(),
		);
	});
});

describe("SignUpForm", () => {
	it("requires a name of at least two characters", async () => {
		const user = userEvent.setup();
		render(<SignUpForm onSwitchToSignIn={() => {}} />);

		await user.type(screen.getByLabelText("Name"), "A");
		await user.click(screen.getByRole("button", { name: "Sign Up" }));

		expect(
			await screen.findByText("Name must be at least 2 characters"),
		).toBeDefined();
		expect(signUp).not.toHaveBeenCalled();
	});
});
