import type { InstanceConfig } from "@drillbox/core/config";
import type { Mail, Mailer } from "@drillbox/core/mail";
import { createTransport, type Transporter } from "nodemailer";

type SmtpConfig = NonNullable<InstanceConfig["smtp"]>;

export class SmtpMailer implements Mailer {
	private readonly transport: Transporter;
	private readonly from: string;

	constructor({ host, port, secure, user, password, from }: SmtpConfig) {
		this.from = from;
		this.transport = createTransport({
			host,
			port,
			secure,
			...(user && { auth: { user, pass: password ?? "" } }),
		});
	}

	async send(mail: Mail): Promise<void> {
		await this.transport.sendMail({ from: this.from, ...mail });
	}
}
