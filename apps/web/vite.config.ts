import tailwindcss from "@tailwindcss/vite";
import { tanstackRouter } from "@tanstack/router-plugin/vite";
import { varlockVitePlugin } from "@varlock/vite-integration";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

import { ENV } from "./src/env";

// nginx forwards the same paths in the web container, so the browser always
// talks to one origin.
const serverPaths = ["/api", "/rpc", "/api-reference", "/mcp"];

export default defineConfig({
	server: {
		port: 3001,
		proxy: Object.fromEntries(
			// Anchored, or "/api" would also match a module path that starts with it.
			serverPaths.map((path) => [`^${path}(/|\\?|$)`, ENV.VITE_SERVER_URL]),
		),
	},
	resolve: {
		tsconfigPaths: true,
	},
	plugins: [
		varlockVitePlugin({ ssrInjectMode: "auto-load" }),
		tailwindcss(),
		tanstackRouter({
			target: "react",
			autoCodeSplitting: true,
		}),
		react(),
	],
});
