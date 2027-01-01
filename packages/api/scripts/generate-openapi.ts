// Writes the OpenAPI spec straight from the router, so the docs site and the CI
// contract diff need no running server or database.
import { writeFile } from "node:fs/promises";
import { generateApiSpec } from "../src/openapi";

const spec = await generateApiSpec("http://localhost:3000/api-reference");
const output = new URL("../openapi.json", import.meta.url);
await writeFile(output, `${JSON.stringify(spec, null, "\t")}\n`);
