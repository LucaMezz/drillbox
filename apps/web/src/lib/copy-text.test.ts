// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";

import { copyText } from "./copy-text";

afterEach(() => {
	vi.unstubAllGlobals();
	Reflect.deleteProperty(document, "execCommand");
});

describe("copyText", () => {
	it("uses the clipboard API when there is one", async () => {
		const writeText = vi.fn().mockResolvedValue(undefined);
		vi.stubGlobal("navigator", { clipboard: { writeText } });

		await expect(copyText("dbx_1")).resolves.toBe(true);
		expect(writeText).toHaveBeenCalledWith("dbx_1");
	});

	it("falls back on plain HTTP, where browsers hide the clipboard API", async () => {
		vi.stubGlobal("navigator", {});
		let copied = "";
		document.execCommand = vi.fn(() => {
			copied = (document.activeElement as HTMLTextAreaElement).value;
			return true;
		});

		await expect(copyText("dbx_2")).resolves.toBe(true);
		expect(copied).toBe("dbx_2");
		expect(document.querySelector("textarea")).toBeNull();
	});

	it("reports failure", async () => {
		vi.stubGlobal("navigator", {});
		document.execCommand = vi.fn(() => false);

		await expect(copyText("dbx_3")).resolves.toBe(false);
	});
});
