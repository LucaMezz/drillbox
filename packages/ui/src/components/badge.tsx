import { cn } from "@drillbox/ui/lib/utils";
import type * as React from "react";

function Badge({ className, ...props }: React.ComponentProps<"span">) {
	return (
		<span
			data-slot="badge"
			className={cn(
				"bg-muted text-foreground inline-flex shrink-0 items-center rounded-md px-2 py-0.5 text-xs font-medium whitespace-nowrap",
				className,
			)}
			{...props}
		/>
	);
}

export { Badge };
