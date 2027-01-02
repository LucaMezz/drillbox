import { createTransport } from "nodemailer";
import { describe, expect, it, vi } from "vitest";

import { SmtpMailer } from "./mailer";

vi.mock("nodemailer", () => ({ createTransport: vi.fn() }));

const server = {
	host: "mail.example.com",
	port: 587,
	secure: false,
	from: "drillbox@example.com",
};

describe("SmtpMailer", () => {
	it.each([
		["no user", {}, undefined],
		["a user alone", { user: "ada" }, { user: "ada", pass: "" }],
		[
			"a user and password",
			{ user: "ada", password: "s3cret" },
			{ user: "ada", pass: "s3cret" },
		],
	])("signs in as configured, with %s", (_label, login, auth) => {
		new SmtpMailer({ ...server, ...login });

		expect(vi.mocked(createTransport).mock.lastCall?.[0]).toEqual({
			host: "mail.example.com",
			port: 587,
			secure: false,
			...(auth && { auth }),
		});
	});
});
