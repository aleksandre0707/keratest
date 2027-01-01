"use client";

import { useEffect, useRef, useState } from "react";
import { Captcha } from "@/components/captcha";
import { CloseIcon, RefreshIcon, SendIcon } from "@/components/icons";
import { Link } from "@/components/link";
import { useLocale, useUi } from "@/components/locale";
import { Message } from "@/components/message";
import {
  MAX_HISTORY,
  MAX_MESSAGE,
  replyBlocks,
  type ChatError,
  type ChatEvent,
  type ChatMessage,
  type Inline,
} from "@/lib/assistant-text";
import { CAPTCHA_FIELD } from "@/lib/captcha";
import { STORE } from "@/lib/store";

const STORAGE = "kera-chat";
// The only address outside the site an answer may link to.
const ALLOWED = [`https://wa.me/${STORE.whatsapp}`];
const ERRORS: readonly ChatError[] = [
  "off",
  "captcha",
  "limit",
  "busy",
  "refused",
  "failed",
  "invalid",
];

function stored(): ChatMessage[] {
  try {
    const value: unknown = JSON.parse(sessionStorage.getItem(STORAGE) ?? "[]");
    if (!Array.isArray(value)) return [];
    return value.filter(
      (m): m is ChatMessage =>
        !!m &&
        (m.role === "user" || m.role === "assistant") &&
        typeof m.text === "string" &&
        m.text.length > 0,
    );
  } catch {
    return [];
  }
}

function Inlines({ parts }: { parts: Inline[] }) {
  return parts.map((part, i) => {
    if (part.kind === "bold") return <strong key={i}>{part.text}</strong>;
    if (part.kind === "text") return <span key={i}>{part.text}</span>;
    const style = "font-semibold text-brand underline underline-offset-2 hover:text-brand-dark";
    return part.href.startsWith("/") ? (
      <Link key={i} href={part.href} className={style}>
        {part.text}
      </Link>
    ) : (
      <a key={i} href={part.href} target="_blank" rel="noopener noreferrer" className={style}>
        {part.text}
      </a>
    );
  });
}

function Reply({ text }: { text: string }) {
  return replyBlocks(text, ALLOWED).map((block, i) =>
    block.kind === "list" ? (
      <ul key={i} className="list-disc space-y-1 pl-5">
        {block.items.map((item, j) => (
          <li key={j}>
            <Inlines parts={item} />
          </li>
        ))}
      </ul>
    ) : (
      <p key={i}>
        <Inlines parts={block.inline} />
      </p>
    ),
  );
}

const bubble = {
  user: "ml-auto max-w-[85%] rounded-2xl rounded-br-md bg-brand px-3.5 py-2 text-white",
  assistant:
    "mr-auto max-w-[92%] space-y-2 rounded-2xl rounded-bl-md bg-surface px-3.5 py-2 text-ink",
};

export function AssistantPanel({ onClose }: { onClose: () => void }) {
  const t = useUi().assistant;
  const locale = useLocale();
  // Only ever rendered in the browser (see the button), so the earlier chat can be read at once.
  const [messages, setMessages] = useState<ChatMessage[]>(stored);
  const [input, setInput] = useState("");
  const [draft, setDraft] = useState<string | null>(null);
  const [looking, setLooking] = useState(false);
  const [error, setError] = useState<ChatError | null>(null);
  // Changes after every answer, so the one-time person-check token is renewed.
  const [round, setRound] = useState(0);
  const form = useRef<HTMLFormElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const end = useRef<HTMLDivElement>(null);
  const request = useRef<AbortController | null>(null);
  const busy = draft !== null;

  useEffect(() => {
    field.current?.focus();
    return () => request.current?.abort();
  }, []);

  useEffect(() => {
    try {
      sessionStorage.setItem(STORAGE, JSON.stringify(messages.slice(-MAX_HISTORY)));
    } catch {
      // Private browsing: the chat simply does not survive a reload.
    }
  }, [messages]);

  useEffect(() => {
    end.current?.scrollIntoView({ block: "end" });
  }, [messages, draft, looking, error]);

  async function send(text: string) {
    const question = text.trim().slice(0, MAX_MESSAGE);
    if (!question || busy) return;
    const history = [...messages, { role: "user" as const, text: question }];
    const captcha = form.current ? new FormData(form.current).get(CAPTCHA_FIELD) : null;
    setMessages(history);
    setInput("");
    setError(null);
    setDraft("");
    setLooking(false);

    let answer = "";
    let failure: ChatError | null = null;
    let finished = false;
    const controller = new AbortController();
    request.current = controller;
    try {
      const response = await fetch("/api/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          lang: locale,
          messages: history.slice(-MAX_HISTORY),
          captcha: typeof captcha === "string" ? captcha : undefined,
        }),
        signal: controller.signal,
      });
      if (!response.ok || !response.body) {
        const data = (await response.json().catch(() => null)) as { error?: ChatError } | null;
        failure = data?.error && ERRORS.includes(data.error) ? data.error : "failed";
      } else {
        const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
        let buffer = "";
        for (;;) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += value;
          const lines = buffer.split("\n");
          buffer = lines.pop() ?? "";
          for (const line of lines) {
            if (!line) continue;
            const event = JSON.parse(line) as ChatEvent;
            if (event.t === "text") {
              answer += event.v;
              setDraft(answer);
              setLooking(false);
            } else if (event.t === "status") setLooking(true);
            else if (event.t === "done") finished = true;
            else if (event.t === "error") failure = event.v;
          }
        }
        if (!finished && !failure) failure = "failed";
      }
    } catch {
      if (controller.signal.aborted) return;
      failure = "failed";
    }

    setDraft(null);
    setLooking(false);
    setRound((n) => n + 1);
    if (answer.trim()) setMessages([...history, { role: "assistant", text: answer.trim() }]);
    else if (failure) {
      // Nothing was answered: the question goes back to the box for another try.
      setMessages(messages);
      setInput(question);
    }
    setError(failure);
    field.current?.focus();
  }

  function reset() {
    request.current?.abort();
    setMessages([]);
    setDraft(null);
    setLooking(false);
    setError(null);
    setInput("");
    field.current?.focus();
  }

  return (
    <div
      role="dialog"
      aria-modal="false"
      aria-labelledby="assistant-title"
      data-testid="assistant"
      onKeyDown={(event) => {
        if (event.key === "Escape") onClose();
      }}
      className="storefront-float fixed inset-x-2 bottom-2 z-40 flex h-[min(36rem,calc(100dvh-1rem))] flex-col overflow-hidden rounded-2xl border border-line bg-white shadow-2xl shadow-black/20 sm:inset-x-auto sm:right-6 sm:bottom-6 sm:h-[min(38rem,calc(100dvh-3rem))] sm:w-[25rem]"
    >
      <div className="flex items-center gap-2 border-b border-line px-4 py-3">
        <h2 id="assistant-title" className="flex-1 text-base font-semibold text-ink">
          {t.title}
          <span className="ml-2 rounded-md bg-brand-soft px-1.5 py-0.5 align-middle text-xs font-semibold text-brand">
            {t.badge}
          </span>
        </h2>
        <button
          type="button"
          onClick={reset}
          aria-label={t.reset}
          title={t.reset}
          disabled={messages.length === 0 && !busy}
          className="flex size-9 items-center justify-center rounded-full text-muted hover:bg-surface hover:text-ink disabled:opacity-40"
        >
          <RefreshIcon className="size-5" />
        </button>
        <button
          type="button"
          onClick={onClose}
          aria-label={t.close}
          title={t.close}
          data-testid="assistant-close"
          className="flex size-9 items-center justify-center rounded-full text-muted hover:bg-surface hover:text-ink"
        >
          <CloseIcon className="size-5" />
        </button>
      </div>

      <div
        className="flex-1 space-y-3 overflow-y-auto px-4 py-4 text-sm leading-relaxed"
        tabIndex={0}
      >
        <div className={bubble.assistant}>
          <p>{t.greeting}</p>
        </div>
        <div role="log" aria-live="polite" className="space-y-3">
          {messages.map((message, i) => (
            <div key={i} className={bubble[message.role]} data-testid={`chat-${message.role}`}>
              <span className="sr-only">{message.role === "user" ? t.you : t.bot} </span>
              {message.role === "user" ? (
                <p className="break-words whitespace-pre-wrap">{message.text}</p>
              ) : (
                <Reply text={message.text} />
              )}
            </div>
          ))}
        </div>
        {messages.length === 0 && !busy ? (
          <ul className="flex flex-wrap gap-2">
            {t.suggestions.map((suggestion) => (
              <li key={suggestion}>
                <button
                  type="button"
                  onClick={() => void send(suggestion)}
                  className="rounded-full border border-brand/40 bg-white px-3 py-1.5 text-left text-sm font-medium text-brand hover:bg-brand-soft"
                >
                  {suggestion}
                </button>
              </li>
            ))}
          </ul>
        ) : null}
        {busy ? (
          // Shown while it is written; screen readers get the finished answer from the log.
          <div className={bubble.assistant} data-testid="chat-draft">
            {draft ? (
              <div aria-hidden="true" className="space-y-2">
                <Reply text={draft} />
              </div>
            ) : null}
            <p role="status" className={draft && !looking ? "sr-only" : "text-muted"}>
              {looking ? t.looking : t.writing}
            </p>
          </div>
        ) : null}
        {error ? (
          <Message tone={error === "refused" ? "info" : "error"} variant="inline">
            {t.errors[error]}
          </Message>
        ) : null}
        <div ref={end} />
      </div>

      <form
        ref={form}
        onSubmit={(event) => {
          event.preventDefault();
          void send(input);
        }}
        className="border-t border-line px-3 pt-3 pb-2"
      >
        <div className="flex items-end gap-2">
          <label htmlFor="assistant-input" className="sr-only">
            {t.label}
          </label>
          <textarea
            id="assistant-input"
            ref={field}
            rows={2}
            value={input}
            maxLength={MAX_MESSAGE}
            placeholder={t.placeholder}
            onChange={(event) => setInput(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
                event.preventDefault();
                void send(input);
              }
            }}
            className="min-h-11 flex-1 resize-none rounded-xl border border-line bg-white px-3 py-2 text-sm text-ink placeholder:text-faint focus:border-brand"
          />
          <button
            type="submit"
            disabled={busy || !input.trim()}
            aria-label={t.send}
            data-testid="assistant-send"
            className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-brand text-white hover:bg-brand-dark disabled:opacity-40"
          >
            <SendIcon className="size-5" />
          </button>
        </div>
        <Captcha resetOn={round} />
        <p className="mt-2 text-xs leading-snug text-faint">{t.note}</p>
      </form>
    </div>
  );
}
