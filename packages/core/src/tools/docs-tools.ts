import { z } from "zod";

import { type Documentation, searchDocs } from "../docs";
import type { Tool } from "./registry";

const searchInput = z.object({
	query: z.string().trim().min(1).max(200).describe("Words to look for."),
});

export function docsTools(documentation: Documentation): Tool[] {
	return [
		{
			name: "search_docs",
			resource: "docs",
			description:
				"Search drillbox's documentation: setup, configuration, sign-in, mail, connected apps and the assistant.",
			access: "read",
			inputSchema: searchInput,
			async run(input) {
				const { query } = input as z.infer<typeof searchInput>;
				return searchDocs(await documentation.pages(), query);
			},
		},
	];
}
