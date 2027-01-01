import starlight from "@astrojs/starlight";
// @ts-check
import { defineConfig } from "astro/config";
import starlightOpenAPI, { openAPISidebarGroups } from "starlight-openapi";

// https://astro.build/config
export default defineConfig({
	integrations: [
		starlight({
			title: "drillbox",
			social: [
				{
					icon: "github",
					label: "GitHub",
					href: "https://github.com/LucaMezz/drillbox",
				},
			],
			plugins: [
				starlightOpenAPI([
					{
						base: "api",
						// Generated from the oRPC router by `generate:openapi`.
						schema: "../../packages/api/openapi.json",
						sidebar: { label: "API reference" },
					},
				]),
			],
			sidebar: [
				{
					label: "Guides",
					items: [{ autogenerate: { directory: "guides" } }],
				},
				...openAPISidebarGroups,
			],
		}),
	],
});
