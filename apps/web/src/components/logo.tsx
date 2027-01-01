export function Logo() {
	return (
		<span className="flex items-center gap-2 font-semibold">
			<span
				aria-hidden
				className="bg-primary text-primary-foreground flex size-7 items-center justify-center rounded-md font-mono text-xs font-bold"
			>
				{">_"}
			</span>
			drillbox
		</span>
	);
}
