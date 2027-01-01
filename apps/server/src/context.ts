import type { Context as ApiContext } from "@drillbox/api/context";
import { AccessKeyService } from "@drillbox/core/access-keys";
import {
	parseInstanceConfig,
	publicInstanceConfig,
} from "@drillbox/core/config";
import { PreferencesService } from "@drillbox/core/preferences";
import { fromNodeHeaders } from "better-auth/node";
import type { Request } from "express";
import { auth } from "./services";

async function notStored(): Promise<never> {
	throw new Error("Not implemented: no database repository yet");
}

// Placeholder until the server composes the database repositories and the
// instance configuration.
const services: ApiContext["services"] = {
	instance: publicInstanceConfig(parseInstanceConfig({ env: {} })),
	preferences: new PreferencesService({ find: notStored, save: notStored }),
	accessKeys: new AccessKeyService({
		insert: notStored,
		listByUser: notStored,
		delete: notStored,
		findByHash: notStored,
		touch: notStored,
	}),
	assistant: null,
};

interface CreateContextOptions {
	req: Request;
}

export async function createContext(
	opts: CreateContextOptions,
): Promise<ApiContext> {
	const session = await auth.api.getSession({
		headers: fromNodeHeaders(opts.req.headers),
	});
	return {
		services,
		session,
	};
}
