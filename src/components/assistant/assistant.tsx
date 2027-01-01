import { assistantMode } from "@/lib/assistant-config";
import { AssistantButton } from "./assistant-button";

/** The shop assistant's chat. Renders nothing until it is switched on (README, "AI-დამხმარე"). */
export function Assistant() {
  if (assistantMode() === "off") return null;
  return <AssistantButton />;
}
