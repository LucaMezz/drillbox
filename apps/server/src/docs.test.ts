import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { docsPages } from "./docs";

let directory: string;
const source = () => docsPages(pathToFileURL(`${directory}/`));

beforeEach(async () => {
	directory = await mkdtemp(join(tmpdir(), "docs-"));
});
afterEach(() => rm(directory, { recursive: true, force: true }));

describe("docsPages", () => {
	it("reads the pages in every folder, titled by their front matter", async () => {
		await mkdir(join(directory, "guides"));
		await writeFile(
			join(directory, "guides", "mail.md"),
			"---\ntitle: Mail\ndescription: x\n---\n\nSet it up.\n",
		);
		await writeFile(join(directory, "index.mdx"), "Welcome.\n");
		await writeFile(join(directory, "image.png"), "");

		expect(await source().pages()).toEqual([
			{ title: "Mail", body: "Set it up." },
			{ title: "index", body: "Welcome." },
		]);
	});

	it("has no pages where the docs were not shipped", async () => {
		await rm(directory, { recursive: true });

		expect(await source().pages()).toEqual([]);
	});

	it("does not take a file for missing docs", async () => {
		await rm(directory, { recursive: true });
		await writeFile(directory, "");

		await expect(source().pages()).rejects.toMatchObject({ code: "ENOTDIR" });
	});

	it("finds the docs of this repository by default", async () => {
		const titles = (await docsPages().pages()).map(({ title }) => title);

		expect(titles).toContain("Configuration");
	});
});
