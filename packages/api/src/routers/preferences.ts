import {
	preferencesPatchSchema,
	preferencesSchema,
} from "@drillbox/core/preferences";

import { protectedProcedure } from "../index";

export const preferencesRouter = {
	get: protectedProcedure
		.output(preferencesSchema)
		.handler(({ context }) =>
			context.services.preferences.get(context.session.user.id),
		),
	update: protectedProcedure
		.input(preferencesPatchSchema)
		.output(preferencesSchema)
		.handler(({ context, input }) =>
			context.services.preferences.update(context.session.user.id, input),
		),
};
