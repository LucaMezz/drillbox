import { Link } from "@tanstack/react-router";

import { Logo } from "./logo";
import UserMenu from "./user-menu";

export default function Header() {
	return (
		<header className="flex h-14 items-center justify-between border-b px-4">
			<Link to="/dashboard">
				<Logo />
			</Link>
			<UserMenu />
		</header>
	);
}
