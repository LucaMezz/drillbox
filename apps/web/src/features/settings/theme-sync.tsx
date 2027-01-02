import { useEffect, useRef } from "react";

import { useTheme } from "@/components/theme-provider";

import { usePreferences } from "./use-preferences";

/** Applies the theme the user chose, which may have been on another device. */
export function ThemeSync() {
	const theme = usePreferences().data?.theme;
	const { setTheme } = useTheme();
	const applied = useRef<string>(undefined);
	useEffect(() => {
		// Only a new choice: `setTheme` changes with every theme, including one that
		// another tab chose, and answering that one with ours would never end.
		if (!theme || theme === applied.current) return;
		applied.current = theme;
		setTheme(theme);
	}, [theme, setTheme]);
	return null;
}
