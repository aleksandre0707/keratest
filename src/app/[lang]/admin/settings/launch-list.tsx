import { launchSummary, type LaunchCheck } from "@/lib/launch";

function Row({ check }: { check: LaunchCheck }) {
  return (
    <li data-testid={`launch-${check.id}`} data-ok={check.ok} className="flex items-start gap-2.5">
      <span
        aria-hidden="true"
        className={`mt-1.5 size-2.5 shrink-0 rounded-full ${check.ok ? "bg-ok" : "bg-accent-strong"}`}
      />
      <span>
        <span className="font-semibold">{check.label}:</span>{" "}
        <span className="sr-only">{check.ok ? "მზადაა. " : "დასასრულებელია. "}</span>
        <span className={check.ok ? "text-muted" : "text-accent-strong"}>{check.detail}</span>
      </span>
    </li>
  );
}

function Group({ title, checks }: { title: string; checks: LaunchCheck[] }) {
  if (checks.length === 0) return null;
  return (
    <>
      <h3 className="mt-5 mb-2 text-[13px] font-bold tracking-wide text-muted uppercase">
        {title}
      </h3>
      <ul className="space-y-2 text-sm">
        {checks.map((check) => (
          <Row key={check.id} check={check} />
        ))}
      </ul>
    </>
  );
}

export function LaunchList({ checks }: { checks: LaunchCheck[] }) {
  const open = launchSummary(checks);
  const summary =
    open.required === 0 && open.advised === 0
      ? "ყველაფერი მზადაა."
      : open.required === 0
        ? `აუცილებელი ყველაფერი მზადაა; სასურველიდან დარჩა ${open.advised}.`
        : `გაშვებამდე დარჩა ${open.required} აუცილებელი${open.advised ? ` და ${open.advised} სასურველი` : ""} საკითხი.`;
  return (
    <section
      aria-labelledby="settings-launch"
      data-testid="launch"
      className="mt-8 rounded-2xl border border-line p-4 sm:p-6"
    >
      <h2 id="settings-launch" className="mb-1 text-lg font-extrabold tracking-tight">
        გაშვების მზადყოფნა
      </h2>
      <p className="max-w-2xl text-[13px] leading-relaxed text-muted">
        რა არის მზად ამ საიტზე და რა აკლია ნამდვილ გაშვებამდე. სია აჩვენებს მხოლოდ იმას, ჩაწერილია
        თუ არა მნიშვნელობა — თვითონ გასაღებები აქ არ ჩანს.
      </p>
      <p data-testid="launch-summary" className="mt-3 text-sm font-semibold">
        {summary}
      </p>
      <Group title="აუცილებელი" checks={checks.filter((c) => c.level === "required")} />
      <Group title="სასურველი" checks={checks.filter((c) => c.level === "advised")} />
    </section>
  );
}
