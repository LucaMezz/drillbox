import {
	BotIcon,
	type LucideIcon,
	PlugIcon,
	ShieldIcon,
	SlidersHorizontalIcon,
	UserIcon,
} from "lucide-react";

import type { InstanceConfig } from "@/lib/instance";

type Section = {
	to: `/settings/${string}`;
	label: string;
	icon: LucideIcon;
	available: (config: InstanceConfig) => boolean;
};

const always = () => true;

const sections = [
	{
		to: "/settings/account",
		label: "Account",
		icon: UserIcon,
		available: always,
	},
	{
		to: "/settings/security",
		label: "Security",
		icon: ShieldIcon,
		available: always,
	},
	{
		to: "/settings/preferences",
		label: "Preferences",
		icon: SlidersHorizontalIcon,
		available: always,
	},
	{
		to: "/settings/assistant",
		label: "Assistant",
		icon: BotIcon,
		// Connected apps obey the tool permissions on this page too.
		available: ({ assistant, mcp }) => assistant || mcp,
	},
	{
		to: "/settings/connected-apps",
		label: "Connected apps",
		icon: PlugIcon,
		available: ({ mcp }) => mcp,
	},
] as const satisfies readonly Section[];

export function settingsSections(config: InstanceConfig) {
	return sections.filter(({ available }) => available(config));
}

export type SettingsPath = (typeof sections)[number]["to"];

export function isSectionAvailable(config: InstanceConfig, path: SettingsPath) {
	return settingsSections(config).some(({ to }) => to === path);
}
