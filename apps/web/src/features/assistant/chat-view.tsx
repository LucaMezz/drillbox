import { Alert } from "@drillbox/ui/components/alert";
import { Bubble, BubbleContent } from "@drillbox/ui/components/bubble";
import { Button } from "@drillbox/ui/components/button";
import {
	Empty,
	EmptyContent,
	EmptyDescription,
	EmptyHeader,
	EmptyMedia,
	EmptyTitle,
} from "@drillbox/ui/components/empty";
import {
	InputGroup,
	InputGroupAddon,
	InputGroupButton,
	InputGroupInput,
} from "@drillbox/ui/components/input-group";
import { Marker, MarkerContent } from "@drillbox/ui/components/marker";
import {
	MessageScroller,
	MessageScrollerButton,
	MessageScrollerContent,
	MessageScrollerItem,
	MessageScrollerProvider,
	MessageScrollerViewport,
} from "@drillbox/ui/components/message-scroller";
import { cn } from "@drillbox/ui/lib/utils";
import {
	ArrowUpIcon,
	Maximize2Icon,
	Minimize2Icon,
	PlusIcon,
	SparklesIcon,
	XIcon,
} from "lucide-react";
import { type FormEvent, useState } from "react";

import { Markdown } from "./markdown";
import { useAssistant } from "./state";
import { ToolCallView } from "./tool-cards";

const suggestions = [
	"What are my preferences?",
	"Switch to the light theme",
	"Which access keys do I have?",
];

type Props = {
	/** Keeps a readable line length where there is room to spare. */
	wide?: boolean;
	onExpand?: () => void;
	onShrink?: () => void;
	onClose: () => void;
};

export function ChatView({ wide, onExpand, onShrink, onClose }: Props) {
	const { reset } = useAssistant();
	const column = cn("w-full", wide && "mx-auto max-w-160");
	return (
		<div className="bg-background flex size-full min-h-0 flex-col">
			<header className="flex h-14 shrink-0 items-center justify-between border-b px-4">
				<h2 className="flex items-center gap-2 text-sm font-semibold">
					<SparklesIcon className="size-4" aria-hidden />
					Ask drillbox
				</h2>
				<div className="flex gap-1">
					<Button
						variant="ghost"
						size="icon"
						aria-label="New chat"
						onClick={reset}
					>
						<PlusIcon aria-hidden />
					</Button>
					{onExpand && (
						<Button
							variant="ghost"
							size="icon"
							aria-label="Full page"
							onClick={onExpand}
						>
							<Maximize2Icon aria-hidden />
						</Button>
					)}
					{onShrink && (
						<Button
							variant="ghost"
							size="icon"
							aria-label="Side panel"
							onClick={onShrink}
						>
							<Minimize2Icon aria-hidden />
						</Button>
					)}
					<Button
						variant="ghost"
						size="icon"
						aria-label="Close chat"
						onClick={onClose}
					>
						<XIcon aria-hidden />
					</Button>
				</div>
			</header>
			<Transcript column={column} />
			<div className="shrink-0 p-4">
				<Composer className={column} />
			</div>
		</div>
	);
}

function Transcript({ column }: { column: string }) {
	const { messages, sending, failed, send, retry } = useAssistant();
	const results = new Map(
		messages.flatMap((message) =>
			message.role === "tool"
				? [[message.toolCallId, message.content] as const]
				: [],
		),
	);

	if (messages.length === 0) {
		return (
			<Empty>
				<EmptyHeader>
					<EmptyMedia variant="icon">
						<SparklesIcon aria-hidden />
					</EmptyMedia>
					<EmptyTitle>Ask about drillbox</EmptyTitle>
					<EmptyDescription>Or tell drillbox what to change.</EmptyDescription>
				</EmptyHeader>
				<EmptyContent>
					{suggestions.map((suggestion) => (
						<Button
							key={suggestion}
							variant="outline"
							onClick={() => send(suggestion)}
						>
							{suggestion}
						</Button>
					))}
				</EmptyContent>
			</Empty>
		);
	}

	return (
		<MessageScrollerProvider autoScroll>
			<MessageScroller className="flex-1">
				<MessageScrollerViewport className="[scrollbar-gutter:auto]">
					<MessageScrollerContent
						className={cn("justify-end gap-3 px-4 pt-4", column)}
						aria-live="polite"
					>
						{messages.map((message, index) => {
							if (message.role === "tool") return null;
							return (
								<MessageScrollerItem
									// The transcript only grows, so the position names a message.
									key={`${index}-${message.role}`}
									className="flex flex-col gap-3"
								>
									{message.role === "user" ? (
										<Bubble align="end" className="self-end">
											<BubbleContent className="rounded-xl">
												{message.content}
											</BubbleContent>
										</Bubble>
									) : (
										<>
											{message.content && (
												<Markdown>{message.content}</Markdown>
											)}
											{message.toolCalls?.map((call) => (
												<ToolCallView
													key={call.id}
													call={call}
													content={results.get(call.id)}
												/>
											))}
										</>
									)}
								</MessageScrollerItem>
							);
						})}
						{sending && (
							<Marker role="status">
								<MarkerContent>Thinking…</MarkerContent>
							</Marker>
						)}
						{failed && (
							<Alert
								variant="destructive"
								className="flex flex-col items-start gap-2"
							>
								<p className="font-medium">The assistant did not answer</p>
								<p>Your message is kept.</p>
								<Button variant="outline" onClick={retry}>
									Try again
								</Button>
							</Alert>
						)}
					</MessageScrollerContent>
				</MessageScrollerViewport>
				<MessageScrollerButton />
			</MessageScroller>
		</MessageScrollerProvider>
	);
}

function Composer({ className }: { className: string }) {
	const { send, sending } = useAssistant();
	const [text, setText] = useState("");
	const submit = (event: FormEvent) => {
		event.preventDefault();
		if (!text.trim() || sending) return;
		send(text.trim());
		setText("");
	};
	return (
		<form className={className} onSubmit={submit}>
			<InputGroup className="h-11 rounded-xl">
				<InputGroupInput
					aria-label="Message"
					placeholder="Ask drillbox..."
					value={text}
					onChange={(event) => setText(event.target.value)}
				/>
				<InputGroupAddon align="inline-end">
					<InputGroupButton
						type="submit"
						variant="default"
						size="icon-sm"
						className="rounded-lg"
						aria-label="Send"
						disabled={sending || !text.trim()}
					>
						<ArrowUpIcon aria-hidden />
					</InputGroupButton>
				</InputGroupAddon>
			</InputGroup>
		</form>
	);
}
