import type { InstanceConfig } from "@/lib/instance";

export type SignInMethod = { id: string; providerId: string };

/** The provider id Better Auth gives to an email and password. */
const passwordProvider = "credential";

export function isPassword({ providerId }: SignInMethod) {
	return providerId === passwordProvider;
}

/** Whether the instance still accepts this method. An account can outlive its provider. */
function isUsable(method: SignInMethod, config: InstanceConfig) {
	return isPassword(method)
		? config.passwordLogin
		: config.ssoProviders.some(({ id }) => id === method.providerId);
}

/** Only when another way to sign in remains, or the user would be locked out. */
export function canUnlink(
	method: SignInMethod,
	methods: SignInMethod[],
	config: InstanceConfig,
) {
	return (
		!isPassword(method) &&
		methods.some((other) => other.id !== method.id && isUsable(other, config))
	);
}
