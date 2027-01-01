import Anthropic from "@anthropic-ai/sdk";
import { TOOLS, type Catalogue, type Turn, type TurnResult } from "@/lib/assistant";
import { assistantModel } from "@/lib/assistant-config";
import type { ChatError } from "@/lib/assistant-text";
import { getActiveProducts, getProduct } from "./catalog";

// The assistant's connections to the outside: the model and the catalogue.

/** The same cached catalogue the shop's pages read: only what a visitor can see. */
export const catalogue: Catalogue = { products: getActiveProducts, product: getProduct };

let client: Anthropic | null = null;

/** Talks to Claude. The key is read from ANTHROPIC_API_KEY on the server. */
export function liveTurn(system: string): Turn {
  client ??= new Anthropic({ timeout: 45_000, maxRetries: 1 });
  const anthropic = client;
  return async (messages, onText) => {
    const stream = anthropic.beta.messages.stream({
      model: assistantModel(),
      // Room for thinking and a chat-sized answer; the length itself is set in the instructions.
      max_tokens: 6000,
      output_config: { effort: "low" },
      // If the model declines a harmless question, the API retries it on another model.
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      system: [{ type: "text", text: system, cache_control: { type: "ephemeral" } }],
      tools: TOOLS,
      messages,
    });
    for await (const event of stream) {
      if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
        onText(event.delta.text);
      }
    }
    const message = await stream.finalMessage();
    return { stop_reason: message.stop_reason, content: message.content };
  };
}

/**
 * A scripted stand-in for local work and browser tests: it searches the real
 * catalogue for the visitor's words and names the first product found.
 */
export const fakeTurn: Turn = async (messages, onText) => {
  const last = messages[messages.length - 1];
  const result = Array.isArray(last?.content)
    ? last.content.find((block) => block.type === "tool_result")
    : undefined;
  if (result && result.type === "tool_result") {
    let text = "ნიმუში პასუხი: ვერაფერი მოიძებნა.";
    try {
      const data = JSON.parse(typeof result.content === "string" ? result.content : "{}") as {
        products?: { name: string; path: string; price: number }[];
      };
      const first = data.products?.[0];
      if (first) text = `ნიმუში პასუხი: **[${first.name}](${first.path})** — ${first.price} ₾.`;
    } catch {
      // keep the "nothing found" text
    }
    onText(text);
    return { stop_reason: "end_turn", content: [{ type: "text", text, citations: null }] };
  }
  return {
    stop_reason: "tool_use",
    content: [
      {
        type: "tool_use",
        id: "fake_call",
        name: "search_products",
        input: { query: typeof last?.content === "string" ? last.content : "" },
      },
    ] as TurnResult["content"],
  };
};

/** What the visitor is told when the model could not be reached. Never includes the error text. */
export function turnError(error: unknown): ChatError {
  if (error instanceof Anthropic.RateLimitError) return "busy";
  if (
    error instanceof Anthropic.AuthenticationError ||
    error instanceof Anthropic.PermissionDeniedError
  ) {
    console.error("assistant: the API key was refused");
    return "failed";
  }
  if (error instanceof Anthropic.APIConnectionError) return "busy";
  if (error instanceof Anthropic.APIError) {
    console.error(`assistant: API error ${error.status ?? ""}`);
    return typeof error.status === "number" && error.status >= 500 ? "busy" : "failed";
  }
  console.error("assistant: unexpected error", error instanceof Error ? error.name : "");
  return "failed";
}
