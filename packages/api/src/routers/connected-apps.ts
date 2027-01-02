import { connectedAppSchema } from "@drillbox/core/connected-apps";
import { ORPCError } from "@orpc/server";
import { z } from "zod";

import { protectedProcedure } from "../index";

const clientSchema = z.object({ clientId: z.string() });

const oauthProcedure = protectedProcedure.use(({ context, next }) => {
	const { connectedApps } = context.services;
	if (!connectedApps) {
		throw new ORPCError("FORBIDDEN", {
			message: "Apps cannot sign in to this instance",
		});
	}
	return next({ context: { connectedApps } });
});

export const connectedAppsRouter = {
	list: oauthProcedure
		.output(z.array(connectedAppSchema))
		.handler(({ context }) => context.connectedApps.list(context.headers)),
	disconnect: oauthProcedure
		.input(clientSchema)
		.output(clientSchema)
		.handler(async ({ context, input }) => {
			await context.connectedApps.disconnect(context.headers, input.clientId);
			return input;
		}),
};
