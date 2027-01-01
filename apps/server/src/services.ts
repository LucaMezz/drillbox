import { createAuth } from "@drillbox/auth";
import { createDb } from "@drillbox/db";

import { ENV } from "./env.server";

export const db = createDb(ENV);
export const auth = createAuth(ENV, db);
