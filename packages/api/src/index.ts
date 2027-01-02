import { NotFoundError } from "@drillbox/core/errors";
import { ORPCError, os } from "@orpc/server";

import type { Context } from "./context";

export const o = os.$context<Context>();

const mapDomainErrors = o.middleware(async ({ next }) => {
	try {
		return await next();
	} catch (error) {
		if (error instanceof NotFoundError) {
			throw new ORPCError("NOT_FOUND", { message: error.message });
		}
		throw error;
	}
});

export const publicProcedure = o.use(mapDomainErrors);

const requireAuth = o.middleware(async ({ context, next }) => {
	if (!context.session?.user) {
		throw new ORPCError("UNAUTHORIZED");
	}
	return next({
		context: {
			session: context.session,
		},
	});
});

export const protectedProcedure = publicProcedure.use(requireAuth);
