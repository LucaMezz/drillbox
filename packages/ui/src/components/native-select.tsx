import { cn } from "@drillbox/ui/lib/utils";
import { ChevronDownIcon } from "lucide-react";
import type * as React from "react";

function NativeSelect({ className, ...props }: React.ComponentProps<"select">) {
	return (
		<div
			data-slot="native-select-wrapper"
			className={cn("relative w-full shrink-0 sm:w-44", className)}
		>
			<select
				data-slot="native-select"
				className="border-input focus-visible:border-ring focus-visible:ring-ring/50 dark:bg-input/30 [&>option]:bg-popover [&>option]:text-popover-foreground h-9 w-full appearance-none rounded-lg border bg-transparent pr-8 pl-3 text-base outline-none focus-visible:ring-1 disabled:cursor-not-allowed disabled:opacity-50 md:text-sm"
				{...props}
			/>
			<ChevronDownIcon
				aria-hidden
				className="text-muted-foreground pointer-events-none absolute top-1/2 right-2.5 size-4 -translate-y-1/2"
			/>
		</div>
	);
}

export { NativeSelect };
