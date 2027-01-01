import { fileURLToPath } from "node:url";

// The same path from `src` and from the bundle in `dist`.
export const migrationsFolder = fileURLToPath(
	new URL("../../../packages/db/src/migrations", import.meta.url),
);
