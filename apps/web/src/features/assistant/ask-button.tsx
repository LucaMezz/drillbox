import { Button } from "@drillbox/ui/components/button";
import { SparklesIcon } from "lucide-react";

import { useOptionalAssistant } from "./state";

export function AskButton() {
	const assistant = useOptionalAssistant();
	if (!assistant?.available) return null;
	return (
		<Button
			variant="outline"
			aria-expanded={assistant.open}
			onClick={() => assistant.setOpen(!assistant.open)}
		>
			<SparklesIcon data-icon="inline-start" aria-hidden />
			Ask drillbox
		</Button>
	);
}
