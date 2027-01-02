import type { ComponentProps } from "react";
import { vi } from "vitest";

export const navigate = vi.fn();

export const useNavigate = () => navigate;

export function Link({
	to,
	activeProps: _activeProps,
	onClick,
	children,
	...props
}: ComponentProps<"a"> & { to: string; activeProps?: object }) {
	return (
		<a
			{...props}
			href={to}
			onClick={(event) => {
				event.preventDefault();
				onClick?.(event);
			}}
		>
			{children}
		</a>
	);
}
