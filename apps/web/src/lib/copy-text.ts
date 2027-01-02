/** Copies text and reports whether it worked. */
export async function copyText(text: string): Promise<boolean> {
	// Browsers only offer the clipboard API on HTTPS and localhost, and many
	// homelab installs are on plain HTTP.
	if (!navigator.clipboard) return copyWithSelection(text);
	try {
		await navigator.clipboard.writeText(text);
		return true;
	} catch {
		return copyWithSelection(text);
	}
}

function copyWithSelection(text: string) {
	const previous = document.activeElement as HTMLElement | null;
	// An open dialog takes focus back from anything outside it.
	const parent =
		previous?.closest("[role=dialog], [role=alertdialog]") ?? document.body;
	const area = document.createElement("textarea");
	area.value = text;
	area.style.position = "fixed";
	area.style.opacity = "0";
	parent.append(area);
	area.focus();
	area.select();
	try {
		return document.execCommand("copy");
	} finally {
		area.remove();
		previous?.focus();
	}
}
