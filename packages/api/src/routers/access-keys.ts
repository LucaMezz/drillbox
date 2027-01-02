import {
	accessKeySummarySchema,
	createAccessKeySchema,
} from "@drillbox/core/access-keys";
import { ORPCError } from "@orpc/server";
import { z } from "zod";

import { protectedProcedure } from "../index";

const keyIdSchema = z.object({ id: z.string() });

export const accessKeysRouter = {
	list: protectedProcedure
		.output(z.array(accessKeySummarySchema))
		.handler(({ context }) =>
			context.services.accessKeys.list(context.session.user.id),
		),
	create: protectedProcedure
		.input(createAccessKeySchema)
		.output(z.object({ key: accessKeySummarySchema, token: z.string() }))
		.handler(({ context, input }) => {
			const { accessKeys, instance } = context.services;
			if (!instance.mcp) {
				throw new ORPCError("FORBIDDEN", {
					message: "This instance does not accept connected apps",
				});
			}
			return accessKeys.create(context.session.user.id, input);
		}),
	revoke: protectedProcedure
		.input(keyIdSchema)
		.output(keyIdSchema)
		.handler(async ({ context, input }) => {
			await context.services.accessKeys.revoke(
				context.session.user.id,
				input.id,
			);
			return { id: input.id };
		}),
};
