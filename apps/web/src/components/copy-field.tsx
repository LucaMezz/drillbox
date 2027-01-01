import { Button } from "@drillbox/ui/components/button";
import { Input } from "@drillbox/ui/components/input";
import { Label } from "@drillbox/ui/components/label";
import { CheckIcon, CopyIcon } from "lucide-react";
import { useId, useState } from "react";

import { copyText } from "@/lib/copy-text";

/** A value to copy. It stays selectable, in case copying is blocked. */
export function CopyField({ label, value }: { label: string; value: string }) {
	const id = useId();
	return (
		<div className="flex flex-col gap-2">
			<Label htmlFor={id}>{label}</Label>
			<div className="flex gap-2">
				<Input
					id={id}
					readOnly
					value={value}
					className="font-mono"
					onFocus={(event) => event.target.select()}
				/>
				<CopyButton text={value} />
			</div>
		</div>
	);
}

export function CopyButton({ text }: { text: string }) {
	const [result, setResult] = useState<"copied" | "failed">();
	return (
		<Button
			type="button"
			variant="outline"
			onClick={async () =>
				setResult((await copyText(text)) ? "copied" : "failed")
			}
		>
			{result === "copied" ? (
				<CheckIcon aria-hidden />
			) : (
				<CopyIcon aria-hidden />
			)}
			<span aria-live="polite">
				{result === "copied"
					? "Copied"
					: result === "failed"
						? "Select and copy"
						: "Copy"}
			</span>
		</Button>
	);
}
