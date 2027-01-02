import { Link, type LinkProps } from "@tanstack/react-router";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

export const textLinkClass =
	"text-foreground rounded-sm text-sm font-medium underline underline-offset-4";

export function AuthHeading({
	icon: Icon,
	title,
	children,
}: {
	icon?: LucideIcon;
	title: string;
	children: ReactNode;
}) {
	return (
		<div className="flex flex-col items-center gap-1.5 text-center">
			{Icon && (
				<span className="bg-muted mb-3.5 rounded-full p-3">
					<Icon aria-hidden className="size-6" />
				</span>
			)}
			<h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
			<p className="text-muted-foreground text-sm">{children}</p>
		</div>
	);
}

export function AuthFooter({
	text,
	to,
	label,
}: {
	text?: string;
	to: LinkProps["to"];
	label: string;
}) {
	return (
		<p className="text-muted-foreground flex justify-center gap-1 text-sm">
			{text}
			<Link to={to} className={textLinkClass}>
				{label}
			</Link>
		</p>
	);
}
