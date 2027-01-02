import { z } from "zod";

import type { Access, KeyIdentity, Resource } from "../access-keys";
import { ToolInputError, ToolNotAvailableError } from "../errors";
import type { ToolPermission } from "../preferences";

export type ToolContext = { userId: string };

export interface Tool {
	name: string;
	description: string;
	/** What the tool works on, and whether it changes it. */
	resource: Resource;
	access: Access;
	/** The chat draws the result itself, so the model need not repeat it. */
	shownInChat?: boolean;
	inputSchema: z.ZodObject;
	/** Receives input already parsed by `inputSchema`: call it through the registry. */
	run(input: unknown, ctx: ToolContext): Promise<unknown>;
}

type Permissions = Record<string, ToolPermission>;

/** An absent `allows` or `permissions` does not restrict anything. */
export type ToolFilter = {
	/** What the caller's access key grants. */
	allows?: KeyIdentity["allows"];
	/** What the user chose for the assistant. */
	permissions?: Permissions;
};

export function permissionFor(
	tool: Tool,
	permissions: Permissions | undefined,
): ToolPermission {
	return (
		permissions?.[tool.name] ?? (tool.access === "read" ? "allow" : "confirm")
	);
}

export class ToolRegistry {
	private readonly tools = new Map<string, Tool>();

	constructor(tools: Tool[]) {
		for (const tool of tools) {
			if (this.tools.has(tool.name)) {
				throw new Error(`Two tools are named "${tool.name}"`);
			}
			this.tools.set(tool.name, tool);
		}
	}

	list(filter: ToolFilter = {}): Tool[] {
		return [...this.tools.values()].filter((tool) => isAvailable(tool, filter));
	}

	/** Does not ask for confirmation: callers check `permissionFor` first. */
	async run(
		name: string,
		input: unknown,
		ctx: ToolContext,
		filter: ToolFilter = {},
	): Promise<unknown> {
		const tool = this.tools.get(name);
		if (!tool || !isAvailable(tool, filter)) {
			throw new ToolNotAvailableError(name);
		}
		const parsed = tool.inputSchema.safeParse(input);
		if (!parsed.success) {
			throw new ToolInputError(z.prettifyError(parsed.error));
		}
		return tool.run(parsed.data, ctx);
	}
}

function isAvailable(tool: Tool, { allows, permissions }: ToolFilter): boolean {
	return (
		(!allows || allows(tool.resource, tool.access)) &&
		permissionFor(tool, permissions) !== "off"
	);
}
