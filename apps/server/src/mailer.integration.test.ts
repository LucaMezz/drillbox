import { type AddressInfo, createServer } from "node:net";
import { expect, it } from "vitest";

import { SmtpMailer } from "./mailer";

it("delivers a mail from the configured address over SMTP", async () => {
	let received = "";
	const server = createServer((socket) => {
		let inMessage = false;
		socket.write("220 test\r\n");
		socket.on("data", (chunk) => {
			received += chunk;
			if (inMessage) {
				if (!received.endsWith("\r\n.\r\n")) return;
				inMessage = false;
			} else if (/^DATA/i.test(chunk.toString())) {
				inMessage = true;
				socket.write("354 go on\r\n");
				return;
			}
			socket.write("250 ok\r\n");
		});
	}).listen(0);
	await new Promise((resolve) => server.once("listening", resolve));
	const { port } = server.address() as AddressInfo;
	const mailer = new SmtpMailer({
		host: "localhost",
		port,
		secure: false,
		from: "drillbox@example.com",
	});

	await mailer.send({
		to: "ada@example.com",
		subject: "Hello",
		text: "A link",
	});
	server.close();

	expect(received).toContain("MAIL FROM:<drillbox@example.com>");
	expect(received).toContain("RCPT TO:<ada@example.com>");
	expect(received).toContain("Subject: Hello");
	expect(received).toContain("A link");
});
