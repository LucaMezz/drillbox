import { Input } from "@drillbox/ui/components/input";
import { Label } from "@drillbox/ui/components/label";
import type { AnyFieldApi } from "@tanstack/react-form";
import { type ComponentProps, useId } from "react";

/** A labelled input bound to a form field, with its validation message. */
export function TextField({
	field,
	label,
	...props
}: { field: AnyFieldApi; label: string } & Omit<
	ComponentProps<typeof Input>,
	"id" | "name" | "value" | "onBlur" | "onChange"
>) {
	const id = useId();
	const error = field.state.meta.errors[0]?.message as string | undefined;

	return (
		<div className="flex flex-col gap-2">
			<Label htmlFor={id}>{label}</Label>
			<Input
				id={id}
				name={field.name}
				value={field.state.value}
				aria-invalid={error ? true : undefined}
				aria-describedby={error ? `${id}-error` : undefined}
				onBlur={field.handleBlur}
				onChange={(event) => field.handleChange(event.target.value)}
				{...props}
			/>
			{error && (
				<p id={`${id}-error`} className="text-destructive text-sm">
					{error}
				</p>
			)}
		</div>
	);
}
