import { loadInstanceConfig } from "./config";
import { ENV } from "./env.server";
import { SmtpMailer } from "./mailer";
import { createServices } from "./services";

const config = loadInstanceConfig(process.env);

/** The services of this process, configured by its environment. */
export const services = createServices({
	config,
	databaseUrl: ENV.DATABASE_URL,
	secret: ENV.BETTER_AUTH_SECRET,
	publicUrl: ENV.BETTER_AUTH_URL,
	webOrigin: ENV.CORS_ORIGIN,
	mailer: config.smtp && new SmtpMailer(config.smtp),
});

// `pnpm auth:generate` reads the Better Auth options from this export.
export const { auth } = services;
