import { Button } from "@drillbox/ui/components/button";

/** Takes the place of content that could not be loaded. */
export function LoadError({
	message = "The server could not be reached.",
	onRetry,
}: {
	message?: string;
	onRetry: () => void;
}) {
	return (
		<div
			role="alert"
			className="flex flex-col items-center gap-3 p-6 text-center text-sm"
		>
			<p>{message}</p>
			<Button variant="outline" onClick={onRetry}>
				Try again
			</Button>
		</div>
	);
}
