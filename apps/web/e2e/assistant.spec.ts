import { expect, test } from "@playwright/test";

test("changes a preference only after the user confirms it in the chat", async ({
	page,
}) => {
	await page.goto("/signup");
	await page.getByLabel("Name", { exact: true }).fill("Ada");
	await page
		.getByLabel("Email", { exact: true })
		.fill(`chat-${Date.now()}@example.com`);
	await page.getByLabel("Password", { exact: true }).fill("correct-horse");
	await page.getByRole("button", { name: "Create account" }).click();

	await page.getByRole("button", { name: "Ask drillbox" }).click();
	await page.getByRole("button", { name: "Switch to the light theme" }).click();
	await expect(page.getByText("Change preferences?")).toBeVisible();
	await expect(page.locator("html")).toHaveClass(/dark/);
	await page.getByRole("button", { name: "Confirm" }).click();

	await expect(page.getByText("Done.")).toBeVisible();
	await expect(page.locator("html")).not.toHaveClass(/dark/);

	// The conversation stays when the chat moves to its own page.
	await page.getByRole("button", { name: "Full page" }).click();
	await expect(page).toHaveURL(/\/assistant/);
	await expect(page.getByText("Done.")).toBeVisible();
});
