import {
	defaultPreferences,
	type Preferences,
	type PreferencesPatch,
} from "./schema";

export interface PreferencesRepository {
	find(userId: string): Promise<Preferences | null>;
	save(userId: string, preferences: Preferences): Promise<void>;
}

export class PreferencesService {
	constructor(private readonly repository: PreferencesRepository) {}

	async get(userId: string): Promise<Preferences> {
		// Merging fills in settings added after the user last saved.
		return merge(defaultPreferences, await this.repository.find(userId));
	}

	async update(userId: string, patch: PreferencesPatch): Promise<Preferences> {
		const updated = merge(await this.get(userId), patch);
		await this.repository.save(userId, updated);
		return updated;
	}
}

function merge(base: Preferences, patch: PreferencesPatch | null): Preferences {
	return {
		theme: patch?.theme ?? base.theme,
		editor: overlay(base.editor, patch?.editor),
		assistant: {
			...overlay(base.assistant, patch?.assistant),
			tools: overlay(base.assistant.tools, patch?.assistant?.tools),
		},
	};
}

function overlay<T extends object>(base: T, patch: Partial<T> = {}): T {
	const given = Object.entries(patch).filter(
		([, value]) => value !== undefined,
	);
	return { ...base, ...Object.fromEntries(given) };
}
