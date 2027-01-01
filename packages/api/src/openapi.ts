import { OpenAPIGenerator } from "@orpc/openapi";
import { OpenAPIReferenceHandlerPlugin } from "@orpc/openapi/plugins";
import { ZodToJsonSchemaConverter } from "@orpc/zod";

import { appRouter } from "./routers/index";

const generator = new OpenAPIGenerator({
	converters: [new ZodToJsonSchemaConverter()],
});

export function generateApiSpec(
	serverUrl: string,
): ReturnType<OpenAPIGenerator["generate"]> {
	return generator.generate(appRouter, {
		base: {
			info: { title: "drillbox API", version: "1.0.0" },
			servers: [{ url: serverUrl }],
		},
	});
}

export const apiReference = new OpenAPIReferenceHandlerPlugin({
	provider: "scalar",
	spec: ({ prefix }) => generateApiSpec(prefix ?? "/"),
});
