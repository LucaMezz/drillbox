import { z } from "zod";

import type { KeyIdentity } from "../access-keys";

/** An app the user let in through OAuth. */
export const connectedAppSchema = z.object({
	clientId: z.string(),
	name: z.string(),
	scopes: z.array(z.string()),
	connectedAt: z.date(),
});
export type ConnectedApp = z.infer<typeof connectedAppSchema>;

export interface ConnectedApps {
	/** The signed-in user's, as told by the request's headers. */
	list(headers: Headers): Promise<ConnectedApp[]>;
	/** Throws `NotFoundError` when the user never let this app in. */
	disconnect(headers: Headers, clientId: string): Promise<void>;
}

/** A request without a usable token, and how to answer it. */
export type Refusal = { status: number; headers: Record<string, string> };

export interface AppTokens {
	verify(headers: Headers): Promise<KeyIdentity | Refusal>;
}
