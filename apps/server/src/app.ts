import { apiReference } from "@drillbox/api/openapi";
import { appRouter } from "@drillbox/api/routers/index";
import { OpenAPIHandler } from "@orpc/openapi/node";
import { onError } from "@orpc/server";
import { RPCHandler } from "@orpc/server/node";
import { toNodeHandler } from "better-auth/node";
import cors from "cors";
import { initLogger } from "evlog";
import {
	type BetterAuthInstance,
	createAuthMiddleware,
} from "evlog/better-auth";
import { evlog, useLogger } from "evlog/express";
import { createFsDrain } from "evlog/fs";
import express, { type RequestHandler } from "express";

import { createContext } from "./context";
import { mcpRoute } from "./mcp";
import type { Services } from "./services";

initLogger({
	env: { service: "drillbox-server" },
	redact: {
		patterns: [
			/(?<=\/reset-password\/)[^/?#\s"]+/g,
			/dbx_[\w-]+/g,
			/(?<=[?&](?:token|code|state)=)[^&#\s"]+/g,
		],
	},
});

export function createApp(services: Services) {
	const { auth, config, trustedOrigins, webOrigin } = services;
	const identifyUser = createAuthMiddleware(auth as BetterAuthInstance, {
		exclude: ["/api/auth/**"],
		maskEmail: true,
	});
	const app = express();

	app.use(
		evlog({
			drain:
				process.env.NODE_ENV === "production" ? undefined : createFsDrain(),
		}),
	);
	app.use(async (req, _res, next) => {
		await identifyUser(useLogger(), req.headers, req.path);
		next();
	});

	app.use(
		cors({
			origin: webOrigin,
			methods: ["GET", "POST", "OPTIONS"],
			allowedHeaders: ["Content-Type", "Authorization"],
			credentials: true,
		}),
	);

	app.all("/api/auth{/*path}", toNodeHandler(auth));

	if (config.mcp.enabled) {
		// Where an app finds out how to sign in.
		app.all("/.well-known/oauth-{*path}", toNodeHandler(auth));
		app.use(mcpRoute(services));
	}

	const rpcHandler = new RPCHandler(appRouter, {
		interceptors: [
			onError((error) => {
				console.error(error);
			}),
		],
	});
	const apiHandler = new OpenAPIHandler(appRouter, {
		plugins: [apiReference],
		interceptors: [
			onError((error) => {
				console.error(error);
			}),
		],
	});

	app.use(["/rpc", "/api-reference"], refuseOtherOrigins(trustedOrigins));
	app.use(async (req, res, next) => {
		const rpcResult = await rpcHandler.handle(req, res, {
			prefix: "/rpc",
			context: () => createContext(services, req),
		});
		if (rpcResult.matched) return;

		const apiResult = await apiHandler.handle(req, res, {
			prefix: "/api-reference",
			context: () => createContext(services, req),
		});
		if (apiResult.matched) return;

		next();
	});

	app.use(express.json());

	app.get("/", (_req, res) => {
		res.status(200).send("OK");
	});

	return app;
}

/**
 * Cookies go along with requests from other ports of this host, and oRPC reads
 * form bodies, which a page may send without asking first. Requests without an
 * Origin header do not come from another page.
 */
function refuseOtherOrigins(trustedOrigins: string[]): RequestHandler {
	return (req, res, next) => {
		const { origin } = req.headers;
		const reads = ["GET", "HEAD", "OPTIONS"].includes(req.method);
		if (reads || origin === undefined || trustedOrigins.includes(origin)) {
			next();
			return;
		}
		res.status(403).json({ message: "Origin not allowed" });
	};
}
