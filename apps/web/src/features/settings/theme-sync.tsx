import { useEffect } from "react";

import { useTheme } from "@/components/theme-provider";

import { usePreferences } from "./use-preferences";

/** Applies the theme the user chose, which may have been on another device. */
export function ThemeSync() {
	const theme = usePreferences().data?.theme;
	const { setTheme } = useTheme();
	useEffect(() => {
		if (theme) setTheme(theme);
	}, [theme, setTheme]);
	return null;
}
