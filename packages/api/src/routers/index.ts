import type { RouterClient } from "@orpc/server";
import { z } from "zod";

import { protectedProcedure, publicProcedure } from "../index";
import { accessKeysRouter } from "./access-keys";
import { assistantRouter } from "./assistant";
import { connectedAppsRouter } from "./connected-apps";
import { instanceRouter } from "./instance";
import { preferencesRouter } from "./preferences";

// Output schemas are the public contract: they appear in the API reference and in
// the OpenAPI diff on pull requests. Fields not listed here are not sent.
const userSchema = z.object({
	id: z.string(),
	name: z.string(),
	email: z.string(),
	emailVerified: z.boolean(),
	image: z.string().nullish(),
	createdAt: z.date(),
	updatedAt: z.date(),
});

export const appRouter = {
	healthCheck: publicProcedure.output(z.literal("OK")).handler(() => {
		return "OK" as const;
	}),
	privateData: protectedProcedure
		.output(z.object({ message: z.string(), user: userSchema }))
		.handler(({ context }) => {
			return {
				message: "This is private",
				user: context.session.user,
			};
		}),
	instance: instanceRouter,
	preferences: preferencesRouter,
	accessKeys: accessKeysRouter,
	connectedApps: connectedAppsRouter,
	assistant: assistantRouter,
};
export type AppRouter = typeof appRouter;
export type AppRouterClient = RouterClient<typeof appRouter>;
