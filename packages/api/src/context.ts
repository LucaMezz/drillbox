import type { Session } from "@drillbox/auth";
import type { Database } from "@drillbox/db";

export type Context = {
  session: Session | null;
  db: Database;
};
