import { vi } from "vitest";

/** Everything the process printed while `action` ran and shortly after. */
export async function captureOutput(action: () => Promise<unknown>) {
	const lines: string[] = [];
	const record = (...parts: unknown[]) => {
		lines.push(
			parts
				.map((part) => {
					if (typeof part === "string") return part;
					if (part instanceof Error) return String(part.stack);
					return JSON.stringify(part);
				})
				.join(" "),
		);
		return true;
	};
	const spies = [
		vi.spyOn(console, "log").mockImplementation(record),
		vi.spyOn(console, "info").mockImplementation(record),
		vi.spyOn(console, "warn").mockImplementation(record),
		vi.spyOn(console, "error").mockImplementation(record),
		vi.spyOn(process.stdout, "write").mockImplementation(record),
	];
	try {
		await action();
		await new Promise((resolve) => setTimeout(resolve, 50));
	} finally {
		for (const spy of spies) spy.mockRestore();
	}
	return lines.join("\n");
}
