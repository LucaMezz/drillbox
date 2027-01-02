import type { IncomingMessage, ServerResponse } from "node:http";
import type { AccessKeys, KeyIdentity } from "@drillbox/core/access-keys";
import type { AppTokens } from "@drillbox/core/connected-apps";
import {
	NotFoundError,
	ToolInputError,
	ToolNotAvailableError,
} from "@drillbox/core/errors";
import type { ToolRegistry } from "@drillbox/core/tools";
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import {
	CallToolRequestSchema,
	type CallToolResult,
	ListToolsRequestSchema,
	type Tool as McpTool,
} from "@modelcontextprotocol/sdk/types.js";
import { z } from "zod";

type Dependencies = {
	registry: ToolRegistry;
	accessKeys: AccessKeys;
	/** Absent where apps can only use access keys. */
	appTokens?: AppTokens | undefined;
	/** Told about failures that the client only hears of as "The tool failed". */
	onError?: (error: unknown) => void;
};

/**
 * A stateless Streamable HTTP endpoint: every request carries an access key and gets its own server.
 * `body` is the parsed JSON body, if the caller has already read the request.
 */
export function createMcpHandler(deps: Dependencies) {
	const { onError = console.error } = deps;
	return async (
		req: IncomingMessage,
		res: ServerResponse,
		body?: unknown,
	): Promise<void> => {
		try {
			await handle(deps, req, res, body);
		} catch (error) {
			onError(error);
			if (res.headersSent) res.end();
			else refuse(res, 500, "Internal server error");
		}
	};
}

async function handle(
	deps: Dependencies,
	req: IncomingMessage,
	res: ServerResponse,
	body: unknown,
) {
	const identity = await authenticate(deps, req);
	if ("status" in identity) {
		refuse(
			res,
			identity.status,
			"A valid access key or sign-in is required",
			identity.headers,
		);
		return;
	}
	// Without sessions there is no stream to open with GET, nor one to DELETE.
	if (req.method !== "POST") {
		refuse(res, 405, "Method not allowed", { allow: "POST" });
		return;
	}

	const server = createServer(deps, identity);
	const transport = new StreamableHTTPServerTransport({
		sessionIdGenerator: undefined,
		enableJsonResponse: true,
	});
	res.on("close", () => {
		void server.close();
	});
	await server.connect(transport);
	await transport.handleRequest(req, res, body);
}

async function authenticate(
	{ accessKeys, appTokens }: Dependencies,
	req: IncomingMessage,
) {
	const { authorization, dpop } = req.headers;
	const key = /^Bearer (dbx_\S*)$/i.exec(authorization ?? "")?.[1];
	if (!key && appTokens) {
		const headers = new Headers(authorization ? { authorization } : {});
		if (typeof dpop === "string") headers.set("dpop", dpop);
		return appTokens.verify(headers);
	}
	const identity = key ? await accessKeys.verify(key) : null;
	return identity ?? { status: 401, headers: { "www-authenticate": "Bearer" } };
}

function refuse(
	res: ServerResponse,
	status: number,
	message: string,
	headers: Record<string, string> = {},
) {
	res.writeHead(status, { "content-type": "application/json", ...headers }).end(
		JSON.stringify({
			jsonrpc: "2.0",
			error: { code: -32000, message },
			id: null,
		}),
	);
}

function createServer(
	{ registry, onError = console.error }: Dependencies,
	{ userId, allows }: KeyIdentity,
): Server {
	const server = new Server(
		{ name: "drillbox", version: "1.0.0" },
		{ capabilities: { tools: {} } },
	);
	// The key alone decides. Clients ask their own users to confirm.
	const filter = { allows };

	server.setRequestHandler(ListToolsRequestSchema, async () => {
		try {
			return {
				tools: registry.list(filter).map((tool) => ({
					name: tool.name,
					description: tool.description,
					inputSchema: z.toJSONSchema(tool.inputSchema, {
						io: "input",
					}) as McpTool["inputSchema"],
					annotations: { readOnlyHint: tool.access === "read" },
				})),
			};
		} catch (error) {
			onError(error);
			// The SDK sends a thrown message to the client as it is.
			throw new Error("The tools could not be listed");
		}
	});

	server.setRequestHandler(
		CallToolRequestSchema,
		async ({ params }): Promise<CallToolResult> => {
			try {
				const result = await registry.run(
					params.name,
					params.arguments ?? {},
					{ userId },
					filter,
				);
				return text(JSON.stringify(result ?? null));
			} catch (error) {
				if (
					error instanceof ToolNotAvailableError ||
					error instanceof ToolInputError ||
					error instanceof NotFoundError
				) {
					return { ...text(error.message), isError: true };
				}
				onError(error);
				return { ...text("The tool failed"), isError: true };
			}
		},
	);

	return server;
}

function text(content: string): CallToolResult {
	return { content: [{ type: "text", text: content }] };
}
