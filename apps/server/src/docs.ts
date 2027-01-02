import { readdir, readFile } from "node:fs/promises";

import type { DocPage, Documentation } from "@drillbox/core/docs";

// The same number of levels up from `src` and from the bundle in `dist`.
const shipped = new URL("../../docs/src/content/docs/", import.meta.url);

/** The pages of the documentation site, read where the server runs. */
export function docsPages(directory: URL = shipped): Documentation {
	let read: Promise<DocPage[]> | undefined;
	return {
		pages() {
			read ??= readPages(directory);
			return read;
		},
	};
}

async function readPages(directory: URL): Promise<DocPage[]> {
	let names: string[];
	try {
		names = await readdir(directory, { recursive: true });
	} catch (error) {
		if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
		return [];
	}
	return Promise.all(
		names
			.filter((name) => /\.mdx?$/.test(name))
			.sort()
			.map(async (name) =>
				page(name, await readFile(new URL(name, directory), "utf8")),
			),
	);
}

function page(name: string, source: string): DocPage {
	const [, header = "", body = source] =
		/^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(source) ?? [];
	const title = /^title: *(.+)$/m.exec(header)?.[1];
	return {
		title: title ?? name.replace(/\.mdx?$/, ""),
		body: body.trim(),
	};
}
