import { z } from "zod";

export const emailSchema = z.email("Enter a valid email address");

export const nameSchema = z.string().trim().min(1, "Enter your name");

export const requiredPasswordSchema = z.string().min(1, "Enter your password");

export function newPasswordSchema(minLength: number) {
	return z
		.string()
		.min(minLength, `Use at least ${minLength} characters`)
		.max(128, "Use at most 128 characters");
}

/** A new password typed twice, which must match. */
export function confirmedPasswordShape(minLength: number) {
	return {
		newPassword: newPasswordSchema(minLength),
		confirmPassword: z.string(),
	};
}

export const passwordsMatch = (value: {
	newPassword: string;
	confirmPassword: string;
}) => value.newPassword === value.confirmPassword;

export const passwordsDiffer = {
	path: ["confirmPassword"],
	message: "The passwords do not match",
};
