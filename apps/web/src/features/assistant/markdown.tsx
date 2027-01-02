import type { ComponentProps } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

/**
 * What the model wrote. Raw HTML is left as text by the library, and images are dropped here:
 * loading one would tell its server whatever the model put in the address.
 */
export function Markdown({ children }: { children: string }) {
	return (
		<div className="[&_code]:bg-muted [&_pre]:bg-muted flex min-w-0 flex-col gap-2 text-sm wrap-break-word [&_code]:rounded [&_code]:px-1 [&_code]:text-xs [&_h1]:font-semibold [&_h2]:font-semibold [&_h3]:font-semibold [&_ol]:list-decimal [&_ol]:pl-5 [&_pre]:overflow-x-auto [&_pre]:rounded-lg [&_pre]:p-3 [&_pre_code]:p-0 [&_td]:border [&_td]:px-2 [&_td]:py-1 [&_th]:border [&_th]:px-2 [&_th]:py-1 [&_th]:text-left [&_ul]:list-disc [&_ul]:pl-5">
			<ReactMarkdown
				remarkPlugins={[remarkGfm]}
				disallowedElements={["img"]}
				components={{ a: Link, table: Table }}
			>
				{children}
			</ReactMarkdown>
		</div>
	);
}

function Link({ node: _, children, ...props }: ComponentProps<"a"> & Node) {
	return (
		<a {...props} className="underline" target="_blank" rel="noreferrer">
			{children}
		</a>
	);
}

/** A wide table scrolls by itself rather than stretching the chat. */
function Table({ node: _, ...props }: ComponentProps<"table"> & Node) {
	return (
		<div className="overflow-x-auto">
			<table {...props} className="w-full border-collapse" />
		</div>
	);
}

type Node = { node?: unknown };
