import { Button } from "@drillbox/ui/components/button";
import {
	AlertDialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogTitle,
} from "@drillbox/ui/components/dialog";
import type { ReactNode } from "react";

import { ErrorAlert } from "./error-alert";
import { Form } from "./form";

type ConfirmDialogProps = {
	open: boolean;
	title: string;
	description: ReactNode;
	confirmLabel: string;
	pending: boolean;
	error: Error | null;
	onConfirm: () => void;
	onClose: () => void;
	/** Extra fields, such as a password. */
	children?: ReactNode;
};

/** Asks before something that cannot be undone. */
export function ConfirmDialog({
	open,
	title,
	description,
	confirmLabel,
	pending,
	error,
	onConfirm,
	onClose,
	children,
}: ConfirmDialogProps) {
	return (
		<AlertDialog open={open} onOpenChange={(next) => !next && onClose()}>
			<DialogContent>
				<DialogTitle>{title}</DialogTitle>
				<DialogDescription>{description}</DialogDescription>
				<Form onSubmit={onConfirm}>
					<ErrorAlert error={error} />
					{children}
					<DialogFooter>
						<Button type="button" variant="outline" onClick={onClose}>
							Cancel
						</Button>
						<Button type="submit" variant="destructive" disabled={pending}>
							{confirmLabel}
						</Button>
					</DialogFooter>
				</Form>
			</DialogContent>
		</AlertDialog>
	);
}
