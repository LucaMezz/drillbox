export type DocPage = { title: string; body: string };

export interface Documentation {
	pages(): Promise<DocPage[]>;
}

type Section = { page: string; heading: string | null; text: string };

const resultLimit = 3;

const commonWords = new Set(
	"and are but can does for from get has have how into its not set that the this use what when where which why will with you your".split(
		" ",
	),
);

/** The sections that use the most words of the query, or the names of all of them if none does. */
export function searchDocs(
	pages: DocPage[],
	query: string,
): { results: Section[]; sections: string[] } {
	const sections = pages.flatMap(sectionsOf);
	const terms = new Set(
		query
			.toLowerCase()
			.split(/[^a-z0-9_]+/)
			.filter((word) => word.length > 2 && !commonWords.has(word)),
	);
	const results = sections
		.map((section) => ({ section, score: score(section, terms) }))
		.filter(({ score }) => score > 0)
		.sort((a, b) => b.score - a.score)
		.slice(0, resultLimit)
		.map(({ section }) => section);
	return {
		results,
		sections: results.length
			? []
			: sections.map(({ page, heading }) =>
					heading ? `${page}: ${heading}` : page,
				),
	};
}

/** A word in a title or heading says more about a section than one in its text. */
function score({ page, heading, text }: Section, terms: Set<string>): number {
	const title = `${page} ${heading ?? ""}`.toLowerCase();
	const body = text.toLowerCase();
	let total = 0;
	for (const term of terms) {
		if (title.includes(term)) total += 3;
		if (body.includes(term)) total += 1;
	}
	return total;
}

function sectionsOf({ title, body }: DocPage): Section[] {
	const sections: Section[] = [];
	let heading: string | null = null;
	let lines: string[] = [];
	let inCode = false;
	const close = () => {
		const text = lines.join("\n").trim();
		if (text) sections.push({ page: title, heading, text });
		lines = [];
	};
	for (const line of body.split("\n")) {
		if (line.startsWith("```")) inCode = !inCode;
		const found = inCode ? null : /^#{2,3} (.+)$/.exec(line);
		if (found) {
			close();
			heading = found[1] ?? null;
		} else {
			lines.push(line);
		}
	}
	close();
	return sections;
}
