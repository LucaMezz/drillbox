import { expect, type Page, test } from "@playwright/test";

const password = "correct-horse";

async function signUp(page: Page) {
	const email = `ada-${Date.now()}-${test.info().workerIndex}@example.com`;
	await page.goto("/signup");
	await page.getByLabel("Name", { exact: true }).fill("Ada");
	await page.getByLabel("Email", { exact: true }).fill(email);
	await page.getByLabel("Password", { exact: true }).fill(password);
	await page.getByRole("button", { name: "Create account" }).click();
	await expect(page.getByText("API: This is private")).toBeVisible();
	return email;
}

test("sends a logged-out visitor from the dashboard to login", async ({
	page,
}) => {
	await page.goto("/dashboard");
	await expect(page).toHaveURL(/\/login/);
	await expect(page.getByRole("button", { name: "Sign in" })).toBeVisible();
});

test("keeps a changed preference after signing out and in again", async ({
	page,
}) => {
	const email = await signUp(page);

	await page.goto("/settings/preferences");
	const tabSize = page.getByLabel("Tab size", { exact: true });
	await expect(tabSize).toHaveValue("4");
	const saved = page.waitForResponse(/\/rpc\/preferences\/update/);
	await tabSize.selectOption("2");
	expect((await saved).ok()).toBe(true);

	await page.goto("/dashboard");
	await page.getByRole("button", { name: "Ada" }).click();
	await page.getByRole("menuitem", { name: "Sign out" }).click();
	await expect(page).toHaveURL(/\/login/);

	await page.getByLabel("Email", { exact: true }).fill(email);
	await page.getByLabel("Password", { exact: true }).fill(password);
	await page.getByRole("button", { name: "Sign in", exact: true }).click();
	await expect(page.getByText("API: This is private")).toBeVisible();
	await page.goto("/settings/preferences");
	await expect(tabSize).toHaveValue("2");
});

test("creates an access key that works until it is revoked", async ({
	page,
	request,
}) => {
	await signUp(page);
	await page.goto("/settings/connected-apps");
	const url = await page
		.getByLabel("MCP server URL", { exact: true })
		.inputValue();

	await page.getByRole("button", { name: "Create access key" }).click();
	const dialog = page.getByRole("dialog");
	await dialog.getByLabel("Name", { exact: true }).fill("Laptop");
	await dialog.getByRole("button", { name: "Create key" }).click();
	const token = await dialog
		.getByLabel("Access key", { exact: true })
		.inputValue();
	await dialog.getByRole("button", { name: "Done" }).click();

	const listTools = () =>
		request.post(url, {
			headers: {
				accept: "application/json, text/event-stream",
				authorization: `Bearer ${token}`,
			},
			data: { jsonrpc: "2.0", id: 1, method: "tools/list" },
		});
	const response = await listTools();
	expect(response.status()).toBe(200);
	expect(await response.text()).toContain("get_profile");

	await page.getByRole("button", { name: "Revoke Laptop" }).click();
	await page
		.getByRole("alertdialog")
		.getByRole("button", { name: "Revoke" })
		.click();
	// The open dialog hides the page behind it from role queries.
	await expect(page.getByRole("alertdialog")).toBeHidden();
	await expect(
		page.getByRole("button", { name: "Revoke Laptop" }),
	).toBeHidden();
	expect((await listTools()).status()).toBe(401);
});
