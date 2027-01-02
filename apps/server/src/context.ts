import type { Context as ApiContext } from "@drillbox/api/context";
import { fromNodeHeaders } from "better-auth/node";
import type { Request } from "express";

import type { Services } from "./services";

export async function createContext(
	{ auth, api }: Services,
	req: Request,
): Promise<ApiContext> {
	const session = await auth.api.getSession({
		headers: fromNodeHeaders(req.headers),
	});
	return { services: api, session };
}
