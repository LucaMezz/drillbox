import { scopeSchema } from "@drillbox/core/access-keys";
import { chatMessageSchema, toolCallSchema } from "@drillbox/core/assistant";
import { toolPermissionSchema } from "@drillbox/core/preferences";
import { permissionFor } from "@drillbox/core/tools";
import { ORPCError } from "@orpc/server";
import { z } from "zod";

import { protectedProcedure } from "../index";

export const assistantRouter = {
	chat: protectedProcedure
		.input(
			z.object({
				messages: z.array(chatMessageSchema).min(1),
				approved: z.array(z.string()),
			}),
		)
		.output(
			z.object({
				messages: z.array(chatMessageSchema),
				pending: z.array(toolCallSchema),
			}),
		)
		.handler(async ({ context, input }) => {
			const { assistant, preferences } = context.services;
			const userId = context.session.user.id;
			if (!assistant) {
				throw new ORPCError("FORBIDDEN", {
					message: "This instance has no assistant",
				});
			}
			if (!(await preferences.get(userId)).assistant.enabled) {
				throw new ORPCError("FORBIDDEN", {
					message: "The assistant is off in your settings",
				});
			}
			return assistant.chat({ userId, ...input });
		}),

	/** Connected apps obey these permissions too, so this needs no assistant. */
	tools: protectedProcedure
		.output(
			z.array(
				z.object({
					name: z.string(),
					description: z.string(),
					access: scopeSchema,
					permission: toolPermissionSchema,
				}),
			),
		)
		.handler(async ({ context }) => {
			const { preferences, tools } = context.services;
			const { assistant } = await preferences.get(context.session.user.id);
			return tools.list().map((tool) => ({
				name: tool.name,
				description: tool.description,
				access: tool.access,
				permission: permissionFor(tool, assistant.tools),
			}));
		}),
};
