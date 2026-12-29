import { AlertIcon, CheckIcon, InfoIcon, WarnIcon } from "./icons";

export type MessageTone = "ok" | "error" | "warn" | "info";

const TONES = {
  ok: { Icon: CheckIcon, text: "text-ok", panel: "border-ok/20 bg-ok-soft", dot: "bg-ok-soft" },
  error: {
    Icon: AlertIcon,
    text: "text-accent-strong",
    panel: "border-accent-strong/20 bg-accent-soft",
    dot: "bg-accent-soft",
  },
  warn: {
    Icon: WarnIcon,
    text: "text-wait",
    panel: "border-wait/25 bg-wait-soft",
    dot: "bg-wait-soft",
  },
  info: {
    Icon: InfoIcon,
    text: "text-brand",
    panel: "border-brand/20 bg-brand-soft",
    dot: "bg-brand-soft",
  },
} as const;

type Props = {
  tone: MessageTone;
  /** `panel` stands on its own line; `inline` sits beside a button or under a field. */
  variant?: "panel" | "inline";
  title?: React.ReactNode;
  children?: React.ReactNode;
  className?: string;
  /** Errors and warnings interrupt (`alert`); the rest is announced politely. */
  role?: "alert" | "status";
  id?: string;
  "data-testid"?: string;
};

/**
 * The one way the site answers an action in place: saved, failed, heads-up.
 * Every message carries an icon, so its meaning never rests on colour alone.
 */
export function Message({
  tone,
  variant = "panel",
  title,
  children,
  className = "",
  role,
  ...rest
}: Props) {
  const { Icon, text, panel, dot } = TONES[tone];
  const live = role ?? (tone === "error" || tone === "warn" ? "alert" : "status");

  if (variant === "inline") {
    return (
      <p
        role={live}
        {...rest}
        className={`flex animate-message-in items-start gap-1.5 text-[13px] leading-5 font-semibold ${text} ${className}`}
      >
        <span className={`flex size-5 shrink-0 items-center justify-center rounded-full ${dot}`}>
          <Icon className="size-3" />
        </span>
        <span className="min-w-0">{children}</span>
      </p>
    );
  }

  return (
    <div
      role={live}
      {...rest}
      className={`flex animate-message-in items-start gap-3 rounded-2xl border p-3.5 ${panel} ${className}`}
    >
      <span
        className={`flex size-7 shrink-0 items-center justify-center rounded-lg bg-white ${text}`}
      >
        <Icon className="size-4" />
      </span>
      <div className="min-w-0 flex-1 self-center text-sm leading-relaxed text-ink">
        {title && <p className={`font-bold ${children ? "mb-0.5" : ""}`}>{title}</p>}
        {children}
      </div>
    </div>
  );
}
