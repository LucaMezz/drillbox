import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@drillbox/ui/components/card";
import { Label } from "@drillbox/ui/components/label";
import { type ReactNode, useId } from "react";

export function SettingsPage({
	title,
	children,
}: {
	title: string;
	children: ReactNode;
}) {
	return (
		<>
			<h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
			{children}
		</>
	);
}

export function SettingsCard({
	title,
	description,
	children,
}: {
	title: string;
	description?: ReactNode;
	children: ReactNode;
}) {
	return (
		<Card>
			<CardHeader>
				<CardTitle>
					<h2>{title}</h2>
				</CardTitle>
				{description && <CardDescription>{description}</CardDescription>}
			</CardHeader>
			<CardContent className="flex flex-col gap-4">{children}</CardContent>
		</Card>
	);
}

/** A labelled control, beside its label where there is room. */
export function SettingRow({
	label,
	description,
	children,
}: {
	label: string;
	description?: string;
	children: (id: string) => ReactNode;
}) {
	const id = useId();
	return (
		<div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
			<div className="flex flex-col gap-1">
				<Label htmlFor={id} id={`${id}-label`}>
					{label}
				</Label>
				{description && (
					<p className="text-muted-foreground text-sm">{description}</p>
				)}
			</div>
			{children(id)}
		</div>
	);
}
