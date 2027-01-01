import { expect, test } from "@playwright/test";

test("sends a logged-out visitor from the dashboard to login", async ({
	page,
}) => {
	await page.goto("/dashboard");
	await expect(page).toHaveURL(/\/login$/);
});

test("signs up, signs out and signs in again", async ({ page }) => {
	const email = `ada-${Date.now()}@example.com`;
	const password = "correct-horse";

	await page.goto("/login");
	await page.getByLabel("Name").fill("Ada");
	await page.getByLabel("Email").fill(email);
	await page.getByLabel("Password").fill(password);
	await page.getByRole("button", { name: "Sign Up" }).click();
	await expect(page.getByText("API: This is private")).toBeVisible();

	await page.getByRole("button", { name: "Ada" }).click();
	await page.getByRole("menuitem", { name: "Sign Out" }).click();
	await expect(page).toHaveURL("http://localhost:3101/");

	await page.goto("/login");
	await page.getByRole("button", { name: /Already have an account/ }).click();
	await page.getByLabel("Email").fill(email);
	await page.getByLabel("Password").fill(password);
	await page
		.getByRole("button", { name: "Sign In", exact: true })
		.last()
		.click();
	await expect(page.getByText("API: This is private")).toBeVisible();
});
