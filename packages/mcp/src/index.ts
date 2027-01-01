import type { IncomingMessage, ServerResponse } from "node:http";
import type { AccessKeyService, Scope } from "@drillbox/core/access-keys";
import {
	NotFoundError,
	ToolInputError,
	ToolNotAvailableError,
} from "@drillbox/core/errors";
import type { PreferencesService } from "@drillbox/core/preferences";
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
	accessKeys: AccessKeyService;
	preferences: PreferencesService;
	/** Told about failures that the client only hears of as "The tool failed". */
	onError?: (error: unknown) => void;
};

type Identity = { userId: string; scopes: Scope[] };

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
	const token = /^Bearer (\S+)$/i.exec(req.headers.authorization ?? "")?.[1];
	const identity = token ? await deps.accessKeys.verify(token) : null;
	if (!identity) {
		refuse(res, 401, "A valid access key is required", {
			"www-authenticate": "Bearer",
		});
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
	{ registry, preferences, onError = console.error }: Dependencies,
	{ userId, scopes }: Identity,
): Server {
	const server = new Server(
		{ name: "drillbox", version: "1.0.0" },
		{ capabilities: { tools: {} } },
	);
	// "confirm" is not applied: MCP clients ask their own users.
	const filter = async () => ({
		scopes,
		permissions: (await preferences.get(userId)).assistant.tools,
	});

	server.setRequestHandler(ListToolsRequestSchema, async () => {
		try {
			return {
				tools: registry.list(await filter()).map((tool) => ({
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
					await filter(),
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
