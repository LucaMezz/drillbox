import { Sheet, SheetContent, SheetTitle } from "@drillbox/ui/components/sheet";
import { useIsMobile } from "@drillbox/ui/hooks/use-mobile";
import { useNavigate } from "@tanstack/react-router";

import { ChatView } from "./chat-view";
import { useAssistant } from "./state";

/** Beside the page on a wide screen, over all of it on a small one. */
export function AssistantPanel() {
	const { available, open, setOpen } = useAssistant();
	const mobile = useIsMobile();
	const navigate = useNavigate();
	if (!available || !open) return null;
	const close = () => setOpen(false);

	if (mobile) {
		return (
			<Sheet open onOpenChange={setOpen}>
				<SheetContent
					showCloseButton={false}
					className="data-[side=right]:w-full data-[side=right]:sm:max-w-none"
				>
					<SheetTitle className="sr-only">Ask drillbox</SheetTitle>
					<ChatView onClose={close} />
				</SheetContent>
			</Sheet>
		);
	}
	return (
		<aside
			aria-label="Assistant"
			// Above the settings sidebar, which is fixed.
			className="sticky top-0 z-20 h-svh w-100 shrink-0 border-l"
		>
			<ChatView
				onClose={close}
				onExpand={() => {
					close();
					void navigate({ to: "/assistant" });
				}}
			/>
		</aside>
	);
}
