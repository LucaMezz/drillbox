abstract class DomainError extends Error {
	constructor(message: string) {
		super(message);
		this.name = new.target.name;
	}
}

/** The instance configuration is invalid. The message names the offending keys. */
export class ConfigError extends DomainError {}

/** The thing does not exist, or belongs to someone else. */
export class NotFoundError extends DomainError {}

/** The tool is unknown, outside the caller's scopes, or switched off. */
export class ToolNotAvailableError extends DomainError {
	constructor(name: string) {
		super(`Tool "${name}" is not available`);
	}
}

export class ToolInputError extends DomainError {}
