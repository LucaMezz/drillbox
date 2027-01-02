import { createMcpHandler } from "@drillbox/mcp";
import express, { type ErrorRequestHandler, type Router } from "express";

import type { Services } from "./services";

/** The MCP endpoint. Mount it before anything else reads the request body. */
export function mcpRoute({ api }: Services): Router {
	const handler = createMcpHandler({
		registry: api.tools,
		accessKeys: api.accessKeys,
		preferences: api.preferences,
	});
	const router = express.Router();
	// Every type is parsed here, so that no body gets past the size limit.
	router.use("/mcp", express.json({ type: () => true }), refuseBadBody);
	router.all("/mcp", (req, res) => handler(req, res, req.body));
	return router;
}

/** Not left to Express, which would print the error: it quotes the body. */
const refuseBadBody: ErrorRequestHandler = (error, _req, res, next) => {
	const status: unknown = error?.status;
	if (typeof status !== "number" || status < 400 || status > 499) {
		next(error);
		return;
	}
	const [code, message] =
		status === 413
			? [-32600, "The request is too large"]
			: [-32700, "The request could not be read"];
	res
		.status(status)
		.json({ jsonrpc: "2.0", error: { code, message }, id: null });
};
