import { cn } from "@drillbox/ui/lib/utils";
import { cva, type VariantProps } from "class-variance-authority";
import type * as React from "react";

const alertVariants = cva("rounded-lg border p-3 text-sm", {
	variants: {
		variant: {
			default: "text-foreground bg-muted/50",
			destructive: "border-destructive/60 text-destructive font-medium",
		},
	},
	defaultVariants: { variant: "default" },
});

function Alert({
	className,
	variant,
	...props
}: React.ComponentProps<"div"> & VariantProps<typeof alertVariants>) {
	return (
		<div
			role={variant === "destructive" ? "alert" : "status"}
			data-slot="alert"
			className={cn(alertVariants({ variant }), className)}
			{...props}
		/>
	);
}

export { Alert };
