import { Switch as SwitchPrimitive } from "@base-ui/react/switch";
import { cn } from "@drillbox/ui/lib/utils";

function Switch({ className, ...props }: SwitchPrimitive.Root.Props) {
	return (
		<SwitchPrimitive.Root
			data-slot="switch"
			className={cn(
				"bg-input focus-visible:border-ring focus-visible:ring-ring/50 data-checked:bg-primary inline-flex h-5 w-9 shrink-0 items-center rounded-full border border-transparent transition-colors outline-none focus-visible:ring-2 data-disabled:cursor-not-allowed data-disabled:opacity-50",
				className,
			)}
			{...props}
		>
			<SwitchPrimitive.Thumb
				data-slot="switch-thumb"
				className="bg-background dark:bg-foreground dark:data-checked:bg-primary-foreground pointer-events-none block size-4 translate-x-0.5 rounded-full transition-transform data-checked:translate-x-4"
			/>
		</SwitchPrimitive.Root>
	);
}

export { Switch };
