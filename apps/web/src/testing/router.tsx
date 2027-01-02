import type { ReactNode } from "react";
import { vi } from "vitest";

export const navigate = vi.fn();

export const useNavigate = () => navigate;

export function Link({ to, children }: { to: string; children: ReactNode }) {
	return <a href={to}>{children}</a>;
}
