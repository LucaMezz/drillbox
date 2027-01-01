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
import express from "express";

import { createContext } from "./context";
import type { Services } from "./services";

initLogger({
	env: { service: "drillbox-server" },
});

export function createApp(services: Services) {
	const { auth, webOrigin } = services;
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
