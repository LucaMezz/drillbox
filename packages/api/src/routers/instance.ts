import { publicInstanceConfigSchema } from "@drillbox/core/config";

import { publicProcedure } from "../index";

export const instanceRouter = {
	config: publicProcedure
		.output(publicInstanceConfigSchema)
		.handler(({ context }) => context.services.instance),
};
