import type { ComponentProps } from "react";

/** A form handled by the app: the browser neither validates it nor leaves the page. */
export function Form({
	onSubmit,
	...props
}: Omit<ComponentProps<"form">, "onSubmit"> & { onSubmit: () => void }) {
	return (
		<form
			noValidate
			className="flex flex-col gap-4"
			onSubmit={(event) => {
				event.preventDefault();
				// A dialog's form is inside the page's form in the React tree.
				event.stopPropagation();
				onSubmit();
			}}
			{...props}
		/>
	);
}
