import { Badge } from "@drillbox/ui/components/badge";
import { CheckIcon } from "lucide-react";
import type { ReactNode } from "react";

import { Logo } from "@/components/logo";

const challenges = [
	{
		title: "Merge overlapping intervals",
		kind: "Code",
		level: "Medium",
		done: true,
	},
	{
		title: "Top customers by monthly spend",
		kind: "SQL",
		level: "Medium",
		done: true,
	},
	{
		title: "Slim this Dockerfile",
		kind: "Docker",
		level: "Easy",
		done: false,
	},
];

export function AuthLayout({ children }: { children: ReactNode }) {
	return (
		<div className="flex min-h-svh">
			<aside className="bg-muted/50 hidden w-[47%] flex-col justify-between border-r p-12 lg:flex">
				<Logo />
				<div className="flex flex-col gap-4">
					<p className="text-5xl font-bold tracking-tight">Drill anything.</p>
					<p className="text-muted-foreground max-w-lg text-lg">
						Code, SQL, Dockerfiles, Terraform, assembly and more, on your own
						server.
					</p>
					<ChallengePreview />
				</div>
				<p className="text-muted-foreground text-sm">
					Self-hosted · open source
				</p>
			</aside>
			<main className="flex flex-1 flex-col gap-12 p-6 lg:items-center lg:justify-center">
				<div className="lg:hidden">
					<Logo />
				</div>
				<div className="mx-auto flex w-full max-w-90 flex-col gap-5">
					{children}
				</div>
			</main>
		</div>
	);
}

function ChallengePreview() {
	return (
		<ul
			aria-hidden
			className="bg-card mt-2 max-w-120 divide-y overflow-hidden rounded-xl border"
		>
			{challenges.map(({ title, kind, level, done }) => (
				<li key={title} className="flex items-center gap-3 px-4 py-3 text-sm">
					<span
						className={`flex size-4.5 shrink-0 items-center justify-center rounded-sm ${done ? "bg-primary text-primary-foreground" : "border-input border"}`}
					>
						{done && <CheckIcon className="size-3" />}
					</span>
					<span className="flex flex-col gap-1">
						<span
							className={`font-medium ${done ? "text-muted-foreground" : ""}`}
						>
							{title}
						</span>
						<span className="text-muted-foreground flex items-center gap-2 text-xs">
							<Badge>{kind}</Badge>
							{level}
						</span>
					</span>
				</li>
			))}
		</ul>
	);
}
