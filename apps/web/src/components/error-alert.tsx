import { Alert } from "@drillbox/ui/components/alert";

/** Shows why a request failed, or nothing if it did not. */
export function ErrorAlert({ error }: { error: Error | null }) {
	return error ? <Alert variant="destructive">{error.message}</Alert> : null;
}
