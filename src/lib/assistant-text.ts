// What the chat window and the server both need to know about a chat message.
// Pure and small: it runs in the browser, so nothing server-only is imported.

/** Longest message a visitor may send. */
export const MAX_MESSAGE = 800;
/** How many earlier messages travel with a new one. */
export const MAX_HISTORY = 16;

export type ChatRole = "user" | "assistant";
export type ChatMessage = { role: ChatRole; text: string };

/** One line from the server while an answer is being written. */
export type ChatEvent =
  | { t: "text"; v: string }
  | { t: "status"; v: "looking" }
  | { t: "done" }
  | { t: "error"; v: ChatError };

export type ChatError = "off" | "captcha" | "limit" | "busy" | "refused" | "failed" | "invalid";

export type Inline =
  | { kind: "text"; text: string }
  | { kind: "bold"; text: string }
  | { kind: "link"; text: string; href: string };

export type ReplyBlock = { kind: "para"; inline: Inline[] } | { kind: "list"; items: Inline[][] };

/** A path on this site: "/p/12-bosch", never "//other.site" or "https://…". */
export function isSitePath(value: string): boolean {
  if (value.length === 0 || value.length > 300) return false;
  if (!value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) return false;
  return !/[\s\\\u0000-\u001f\u007f]/.test(value);
}

const INLINE = /\*\*([^*\n]+)\*\*|\[([^\]\n]+)\]\(([^)\s]+)\)/g;

/**
 * Bold and links inside one line. Only links that stay on this site (or open
 * the shop's WhatsApp) become links; anything else is shown as its text, so
 * an answer can never send a visitor to an address the shop did not choose.
 */
export function replyInline(line: string, allowed: readonly string[] = []): Inline[] {
  const out: Inline[] = [];
  let last = 0;
  for (const match of line.matchAll(INLINE)) {
    if (match.index > last) out.push({ kind: "text", text: line.slice(last, match.index) });
    if (match[1] !== undefined) {
      // "**[name](/p/1)**": the link is what matters, and links are already set in bold.
      if (match[1].includes("](")) out.push(...replyInline(match[1], allowed));
      else out.push({ kind: "bold", text: match[1] });
    } else {
      const text = (match[2] ?? "").replaceAll("**", "");
      const href = match[3] ?? "";
      if (isSitePath(href) || allowed.some((prefix) => href.startsWith(prefix))) {
        out.push({ kind: "link", text, href });
      } else out.push({ kind: "text", text });
    }
    last = match.index + match[0].length;
  }
  if (last < line.length) out.push({ kind: "text", text: line.slice(last) });
  return out;
}

const BULLET = /^\s*(?:[-*•]|\d{1,2}[.)])\s+(.*)$/;

/** An answer as paragraphs and lists. The text itself is never treated as HTML. */
export function replyBlocks(text: string, allowed: readonly string[] = []): ReplyBlock[] {
  const blocks: ReplyBlock[] = [];
  let list: Inline[][] | null = null;
  for (const raw of text.split("\n")) {
    const line = raw.replace(/^#{1,6}\s+/, "").trimEnd();
    if (!line.trim()) {
      list = null;
      continue;
    }
    const bullet = BULLET.exec(line);
    if (bullet) {
      if (!list) {
        list = [];
        blocks.push({ kind: "list", items: list });
      }
      list.push(replyInline(bullet[1] ?? "", allowed));
    } else {
      list = null;
      blocks.push({ kind: "para", inline: replyInline(line.trim(), allowed) });
    }
  }
  return blocks;
}

/**
 * The conversation a browser sent, or null when it is not one: a list that
 * ends with the visitor's message, within the size limits. Older messages are
 * dropped from the front so the list always starts with the visitor.
 */
export function parseChat(value: unknown): ChatMessage[] | null {
  if (!Array.isArray(value) || value.length === 0 || value.length > 60) return null;
  const messages: ChatMessage[] = [];
  for (const item of value) {
    if (!item || typeof item !== "object") return null;
    const { role, text } = item as { role?: unknown; text?: unknown };
    if ((role !== "user" && role !== "assistant") || typeof text !== "string") return null;
    const clean = text.trim();
    if (!clean) return null;
    if (role === "user" && clean.length > MAX_MESSAGE) return null;
    // An answer is cut, not refused: it is only there for context.
    messages.push({ role, text: role === "assistant" ? clean.slice(0, 4000) : clean });
  }
  if (messages[messages.length - 1]?.role !== "user") return null;
  let kept = messages.slice(-MAX_HISTORY);
  while (kept[0] && kept[0].role !== "user") kept = kept.slice(1);
  return kept;
}
