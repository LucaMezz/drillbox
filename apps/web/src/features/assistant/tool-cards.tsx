import { Badge } from "@drillbox/ui/components/badge";
import { Button } from "@drillbox/ui/components/button";
import {
	Card,
	CardContent,
	CardHeader,
	CardTitle,
} from "@drillbox/ui/components/card";
import {
	Marker,
	MarkerContent,
	MarkerIcon,
} from "@drillbox/ui/components/marker";
import { Link } from "@tanstack/react-router";
import {
	CheckIcon,
	CircleAlertIcon,
	SlidersHorizontalIcon,
	XIcon,
} from "lucide-react";
import type { ReactNode } from "react";

import type { AccessKey } from "@/features/settings/access-keys";
import { accessLabel } from "@/features/settings/permissions";
import type { Preferences } from "@/features/settings/preferences-patch";
import { usePreferences } from "@/features/settings/use-preferences";
import { toolLabel } from "@/lib/tool-label";

import { type ToolCall, useAssistant } from "./state";

const notApproved = "The user did not approve this call";

const done: Record<string, string> = {
	get_profile: "Read your profile",
	get_preferences: "Read your preferences",
	update_preferences: "Changed your preferences",
	list_access_keys: "Listed your access keys",
	search_docs: "Searched the documentation",
};

const settingLabels: Record<string, string> = {
	theme: "Theme",
	"editor.fontSize": "Font size",
	"editor.tabSize": "Tab size",
	"editor.keymap": "Keymap",
	"editor.wordWrap": "Word wrap",
	"assistant.enabled": "Assistant",
	"assistant.hints": "Assistant hints",
};

/** Preferences, or a change to them, as one list of settings. */
function settings(value: unknown): [string, string][] {
	return Object.keys(settingLabels).flatMap((path) => {
		const found = path
			.split(".")
			.reduce<unknown>(
				(at, key) => (at as Record<string, unknown> | undefined)?.[key],
				value,
			);
		return found === undefined ? [] : [[path, format(path, found)]];
	});
}

function format(path: string, value: unknown) {
	if (typeof value === "boolean") return value ? "On" : "Off";
	if (path === "editor.tabSize") return `${value} spaces`;
	if (path === "editor.fontSize") return `${value} px`;
	const text = String(value);
	return text.charAt(0).toUpperCase() + text.slice(1);
}

function Rows({ children }: { children: ReactNode }) {
	return <dl className="flex flex-col gap-2">{children}</dl>;
}

function Row({ label, children }: { label: string; children: ReactNode }) {
	return (
		<div className="flex items-center justify-between gap-4">
			<dt className="text-muted-foreground">{label}</dt>
			<dd className="flex items-center gap-2">{children}</dd>
		</div>
	);
}

function Widget({ children }: { children: ReactNode }) {
	return (
		<Card size="sm">
			<CardContent>{children}</CardContent>
		</Card>
	);
}

function ResultWidget({ name, result }: { name: string; result: unknown }) {
	if (name === "get_preferences") {
		return (
			<Widget>
				<Rows>
					{settings(result as Preferences).map(([path, value]) => (
						<Row key={path} label={settingLabels[path] ?? path}>
							{value}
						</Row>
					))}
				</Rows>
			</Widget>
		);
	}
	if (name === "get_profile") {
		const { name: who, email } = result as { name: string; email: string };
		return (
			<Widget>
				<Rows>
					<Row label="Name">{who}</Row>
					<Row label="Email">{email}</Row>
				</Rows>
			</Widget>
		);
	}
	if (name === "list_access_keys") {
		const keys = result as AccessKey[];
		if (keys.length === 0) return null;
		return (
			<Widget>
				<ul className="flex flex-col gap-2">
					{keys.map((key) => (
						<li key={key.id} className="flex justify-between gap-4">
							<div className="min-w-0">
								<p className="truncate font-medium">{key.name}</p>
								<p className="text-muted-foreground">
									{key.expiresAt
										? `Expires ${new Date(key.expiresAt).toLocaleDateString()}`
										: "Never expires"}
								</p>
							</div>
							<Badge>{accessLabel(key.permissions)}</Badge>
						</li>
					))}
				</ul>
			</Widget>
		);
	}
	return null;
}

/** A change, before the user answers, after it was made, or after it was cancelled. */
function ChangeCard({
	call,
	state,
}: {
	call: ToolCall;
	state: "asking" | "made" | "cancelled";
}) {
	const { confirm, cancel, sending } = useAssistant();
	const current = usePreferences().data;
	const isPreferences = call.name === "update_preferences";
	const before = new Map(settings(current));
	const subject = isPreferences ? "preferences" : toolLabel(call.name);
	const title = {
		asking: isPreferences ? "Change preferences?" : `${subject}?`,
		made: isPreferences ? "Preferences updated" : `${subject} done`,
		cancelled: isPreferences ? "Change cancelled" : `${subject} cancelled`,
	}[state];
	const Icon = {
		asking: SlidersHorizontalIcon,
		made: CheckIcon,
		cancelled: XIcon,
	}[state];

	return (
		<Card size="sm">
			<CardHeader>
				<CardTitle className="flex items-center gap-2">
					<Icon className="size-4" aria-hidden />
					{title}
				</CardTitle>
			</CardHeader>
			{state !== "cancelled" && (
				<CardContent>
					{isPreferences ? (
						<Rows>
							{settings(call.input).map(([path, value]) => (
								<Row key={path} label={settingLabels[path] ?? path}>
									{state === "asking" &&
										before.has(path) &&
										before.get(path) !== value && (
											<>
												<span className="text-muted-foreground">
													{before.get(path)}
												</span>
												<span aria-hidden>→</span>
											</>
										)}
									<span className="font-medium">{value}</span>
								</Row>
							))}
						</Rows>
					) : (
						<pre className="overflow-x-auto">
							{JSON.stringify(call.input, null, 2)}
						</pre>
					)}
				</CardContent>
			)}
			{state === "asking" && (
				<CardContent className="flex justify-end gap-2">
					<Button
						variant="outline"
						disabled={sending}
						onClick={() => cancel(call.id)}
					>
						Cancel
					</Button>
					<Button disabled={sending} onClick={() => confirm(call.id)}>
						Confirm
					</Button>
				</CardContent>
			)}
			{state === "made" && isPreferences && (
				<CardContent className="flex justify-end">
					<Button
						variant="outline"
						nativeButton={false}
						render={<Link to="/settings/preferences" />}
					>
						Open settings
					</Button>
				</CardContent>
			)}
		</Card>
	);
}

function Trace({
	failed,
	children,
}: {
	failed?: boolean;
	children: ReactNode;
}) {
	const Icon = failed ? CircleAlertIcon : CheckIcon;
	return (
		<Marker>
			<MarkerIcon>
				<Icon aria-hidden />
			</MarkerIcon>
			<MarkerContent>{children}</MarkerContent>
		</Marker>
	);
}

/** What one tool call did, or is asking to do. `content` is its result. */
export function ToolCallView({
	call,
	content,
}: {
	call: ToolCall;
	content: string | undefined;
}) {
	const { pending } = useAssistant();
	// Only changes are asked about, unless the user chose otherwise for a tool.
	const changes = !done[call.name] || call.name === "update_preferences";

	if (content === undefined) {
		if (!pending.some(({ id }) => id === call.id)) return null;
		return <ChangeCard call={call} state="asking" />;
	}
	const result = JSON.parse(content) as { error?: string } | null;
	if (result?.error === notApproved) {
		return <ChangeCard call={call} state="cancelled" />;
	}
	if (result?.error) {
		return (
			<Trace failed>
				{toolLabel(call.name)} failed: {result.error}
			</Trace>
		);
	}
	if (changes) return <ChangeCard call={call} state="made" />;
	return (
		<>
			<Trace>{done[call.name]}</Trace>
			<ResultWidget name={call.name} result={result} />
		</>
	);
}
