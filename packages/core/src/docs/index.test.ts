import { describe, expect, it } from "vitest";

import { searchDocs } from "./index";

const pages = [
	{
		title: "Configuration",
		body: [
			"How to set up an instance.",
			"## Mail",
			"Set `SMTP_URL` to send mail.",
			"## Single sign-on",
			"Add a provider to `drillbox.yml`.",
			"```yaml",
			"# not a heading",
			"```",
		].join("\n"),
	},
	{ title: "Getting started", body: "Run `pnpm dev` to start." },
];

describe("searchDocs", () => {
	it("returns the sections that match, best first", () => {
		const { results } = searchDocs(pages, "how do I send mail?");

		expect(results[0]).toEqual({
			page: "Configuration",
			heading: "Mail",
			text: "Set `SMTP_URL` to send mail.",
		});
	});

	it("keeps a code comment inside its section", () => {
		const { results } = searchDocs(pages, "sign-on provider");

		expect(results[0]?.heading).toBe("Single sign-on");
		expect(results[0]?.text).toContain("# not a heading");
	});

	it("names the sections there are when none matches", () => {
		expect(searchDocs(pages, "kubernetes")).toEqual({
			results: [],
			sections: [
				"Configuration",
				"Configuration: Mail",
				"Configuration: Single sign-on",
				"Getting started",
			],
		});
	});

	it("returns at most three sections", () => {
		const many = [1, 2, 3, 4].map((n) => ({ title: `P${n}`, body: "mail" }));

		expect(searchDocs(many, "mail").results).toHaveLength(3);
	});
});
