import { Link } from "@tanstack/react-router";

import { AskButton } from "@/features/assistant/ask-button";

import { Logo } from "./logo";
import UserMenu from "./user-menu";

/** `ask` is off where the chat already fills the page. */
export default function Header({ ask = true }: { ask?: boolean }) {
	return (
		<header className="flex h-14 items-center justify-between border-b px-4">
			<Link to="/dashboard">
				<Logo />
			</Link>
			<div className="flex items-center gap-2">
				{ask && <AskButton />}
				<UserMenu />
			</div>
		</header>
	);
}
