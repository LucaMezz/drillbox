/** "get_profile" as "Get profile". */
export function toolLabel(name: string) {
	const words = name.replaceAll("_", " ");
	return words.charAt(0).toUpperCase() + words.slice(1);
}
