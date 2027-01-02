import { createHash, randomBytes } from "node:crypto";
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

test("lets an app in once the user signs in and allows it", async ({
	page,
	request,
}) => {
	const email = await signUp(page);
	await page.context().clearCookies();
	const redirectUri = "http://127.0.0.1:9999/callback";
	await page.route(`${redirectUri}*`, (route) => route.fulfill({ body: "ok" }));

	const auth = "http://localhost:3000/api/auth/oauth2";
	const registered = await request.post(`${auth}/register`, {
		data: {
			client_name: "Test app",
			redirect_uris: [redirectUri],
			token_endpoint_auth_method: "none",
			application_type: "native",
		},
	});
	const { client_id } = await registered.json();
	const verifier = randomBytes(32).toString("base64url");
	const resource = "http://localhost:3101/mcp";
	const query = new URLSearchParams({
		response_type: "code",
		client_id,
		redirect_uri: redirectUri,
		scope: "profile:read preferences:read",
		resource,
		code_challenge: createHash("sha256").update(verifier).digest("base64url"),
		code_challenge_method: "S256",
	});

	await page.goto(`${auth}/authorize?${query}`);
	await page.getByLabel("Email", { exact: true }).fill(email);
	await page.getByLabel("Password", { exact: true }).fill(password);
	await page.getByRole("button", { name: "Sign in", exact: true }).click();
	await page.getByRole("checkbox", { name: "Read preferences" }).click();
	await page.getByRole("button", { name: "Allow" }).click();
	await page.waitForURL(`${redirectUri}*`);

	const code = new URL(page.url()).searchParams.get("code") ?? "";
	const exchanged = await request.post(`${auth}/token`, {
		form: {
			grant_type: "authorization_code",
			client_id,
			code,
			redirect_uri: redirectUri,
			code_verifier: verifier,
			resource,
		},
	});
	const { access_token } = await exchanged.json();
	const listed = await request.post(resource, {
		headers: {
			accept: "application/json, text/event-stream",
			authorization: `Bearer ${access_token}`,
		},
		data: { jsonrpc: "2.0", id: 1, method: "tools/list" },
	});
	const { result } = await listed.json();
	expect(result.tools.map(({ name }: { name: string }) => name)).toEqual([
		"get_profile",
	]);
});
