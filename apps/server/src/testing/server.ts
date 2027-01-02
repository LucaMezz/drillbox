import type { AddressInfo } from "node:net";
import { parseInstanceConfig } from "@drillbox/core/config";
import type { Mail } from "@drillbox/core/mail";

import { createApp } from "../app";
import { createServices } from "../services";
import { testDatabaseUrl } from "./database-url";
import type { OidcProfile, OidcProvider } from "./oidc-provider";

const publicUrl = "http://localhost:3001";
export const password = "correct-horse";

let users = 0;
export function newEmail(domain = "example.com") {
	users += 1;
	return `user-${process.pid}-${Date.now()}-${users}@${domain}`;
}

/** Cookies kept between requests, as a browser would. */
class Client {
	private readonly cookies = new Map<string, string>();

	constructor(private readonly baseUrl: string) {}

	async request(path: string, init: RequestInit = {}) {
		const response = await fetch(new URL(path, this.baseUrl), {
			redirect: "manual",
			...init,
			headers: {
				"content-type": "application/json",
				origin: publicUrl,
				cookie: [...this.cookies].map((pair) => pair.join("=")).join("; "),
				...init.headers,
			},
		});
		for (const cookie of response.headers.getSetCookie()) {
			const [pair = ""] = cookie.split(";");
			const split = pair.indexOf("=");
			const [name, value] = [pair.slice(0, split), pair.slice(split + 1)];
			if (value === "" || /max-age=0/i.test(cookie)) this.cookies.delete(name);
			else this.cookies.set(name, value);
		}
		return response;
	}

	post(path: string, body: unknown = {}) {
		return this.request(path, { method: "POST", body: JSON.stringify(body) });
	}

	/** Opens an absolute link, such as one from a mail, on the test server. */
	open(link: string) {
		const { pathname, search } = new URL(link, publicUrl);
		return this.request(pathname + search);
	}

	/** The signed-in user, or null. */
	async user(): Promise<Record<string, unknown> | null> {
		const response = await this.request("/api/auth/get-session");
		const body = (await response.json()) as {
			user: Record<string, unknown>;
		} | null;
		return body?.user ?? null;
	}

	signUp(email: string) {
		return this.post("/api/auth/sign-up/email", {
			name: "Ada",
			email,
			password,
		});
	}

	signIn(email: string, secret = password) {
		return this.post("/api/auth/sign-in/email", { email, password: secret });
	}

	/** Returns the address the browser ends up at. */
	async signInWithSso(provider: OidcProvider, profile: OidcProfile) {
		return this.followSso(provider, profile, "/api/auth/sign-in/social");
	}

	async linkSso(provider: OidcProvider, profile: OidcProfile) {
		return this.followSso(provider, profile, "/api/auth/link-social");
	}

	private async followSso(
		provider: OidcProvider,
		profile: OidcProfile,
		path: string,
	) {
		const started = await this.post(path, {
			provider: "home",
			callbackURL: "/done",
			errorCallbackURL: "/failed",
		});
		const { url } = (await started.json()) as { url: string };
		const authorizationUrl = new URL(url);
		provider.approve(profile, authorizationUrl);
		const { searchParams } = authorizationUrl;
		const callback = new URL(searchParams.get("redirect_uri") ?? "");
		callback.searchParams.set("code", "code");
		callback.searchParams.set("state", searchParams.get("state") ?? "");
		const response = await this.open(callback.href);
		return response.headers.get("location") ?? "";
	}
}

/** The real server on a free port, configured by the contents of drillbox.yml. */
export async function startServer(file: Record<string, unknown> = {}) {
	const mails: Mail[] = [];
	const config = parseInstanceConfig({ file, env: {} });
	const services = createServices({
		config,
		databaseUrl: testDatabaseUrl,
		secret: "integration-test-secret-not-used-anywhere",
		publicUrl,
		webOrigin: publicUrl,
		mailer: config.smtp && {
			send: async (mail) => void mails.push(mail),
		},
	});
	const server = createApp(services).listen(0);
	await new Promise((resolve) => server.once("listening", resolve));
	const { port } = server.address() as AddressInfo;

	const url = `http://localhost:${port}`;

	return {
		services,
		url,
		client: () => new Client(url),
		/** The link in the last mail sent to this address. */
		linkMailedTo(email: string) {
			const mail = mails.findLast(({ to }) => to === email);
			const link = mail?.text.match(/https?:\/\/\S+/)?.[0];
			if (!link) throw new Error(`No link was mailed to ${email}`);
			return link;
		},
		mailsTo: (email: string) => mails.filter(({ to }) => to === email),
		async close() {
			server.close();
			await services.db.$client.end();
		},
	};
}

export type TestServer = Awaited<ReturnType<typeof startServer>>;
