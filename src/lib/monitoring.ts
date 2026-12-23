// Error monitoring (Sentry): what is sent and, above all, what is not. The
// shop handles names, phones, addresses and one-time links; none of that may
// leave with an error report. Pure functions, shared by the browser, the
// server and the edge runtime. Off until NEXT_PUBLIC_SENTRY_DSN is set.

export function monitoringDsn(): string {
  return process.env.NEXT_PUBLIC_SENTRY_DSN ?? "";
}

/** Where the browser posts reports, for the content security policy; "" for no or a bad DSN. */
export function monitoringOrigin(dsn: string): string {
  try {
    const url = new URL(dsn);
    // Plain http only for a collector on this machine (local checks).
    const local = url.protocol === "http:" && ["127.0.0.1", "localhost"].includes(url.hostname);
    return (url.protocol === "https:" || local) && url.username ? url.origin : "";
  } catch {
    return "";
  }
}

const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi;
const EMAIL = /[^\s@<>"'/]+@[^\s@<>"'/]+\.[a-z]{2,}/gi;
// Nine or more digits, however they are spaced: a phone, a tax id, an account.
const LONG_NUMBER = /\+?\d(?:[\s-]?\d){8,}/g;

/** Text with anything that looks like an address, a phone or a one-time token blanked. */
export function scrubText(text: string): string {
  return text.replace(UUID, "[id]").replace(EMAIL, "[email]").replace(LONG_NUMBER, "[number]");
}

/**
 * An address without its query (search words, tokens, "next" targets) and
 * with one-time and personal path parts blanked: /offer/<token>, /order/<number>.
 */
export function scrubUrl(value: string): string {
  const [base] = value.split(/[?#]/);
  return scrubText(base).replace(/\/(order|orders)\/K-\d+/gi, "/$1/[order]");
}

type Dict = Record<string, unknown>;
const isDict = (value: unknown): value is Dict =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** Every string inside, however deep: addresses lose their query, text its personal parts. */
function scrubDeep(value: unknown, key = ""): unknown {
  if (typeof value === "string")
    return /path|url|route/i.test(key) ? scrubUrl(value) : scrubText(value);
  if (Array.isArray(value)) return value.map((item) => scrubDeep(item, key));
  if (isDict(value)) {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, scrubDeep(v, k)]));
  }
  return value;
}

function scrubBreadcrumb(crumb: Dict): Dict {
  const data = isDict(crumb.data) ? { ...crumb.data } : undefined;
  if (data) {
    for (const key of ["url", "to", "from"]) {
      if (typeof data[key] === "string") data[key] = scrubUrl(data[key]);
    }
    // Request and response bodies, typed values.
    for (const key of ["body", "request_body", "response_body", "arguments", "value"]) {
      delete data[key];
    }
  }
  return {
    ...crumb,
    ...(typeof crumb.message === "string" ? { message: scrubText(crumb.message) } : {}),
    ...(data ? { data } : {}),
  };
}

/**
 * Applied to every report before it is sent (`beforeSend`). Keeps the error,
 * its stack and the page it happened on; removes who it happened to.
 */
export function scrubEvent<T extends object>(event: T): T {
  const out: Dict = { ...(event as Dict) };
  delete out.user;
  delete out.server_name;

  if (isDict(out.request)) {
    const request = out.request;
    const headers = isDict(request.headers) ? request.headers : {};
    const agent = headers["user-agent"] ?? headers["User-Agent"];
    out.request = {
      ...(typeof request.method === "string" ? { method: request.method } : {}),
      ...(typeof request.url === "string" ? { url: scrubUrl(request.url) } : {}),
      // No cookies, no form data, no query, no address of the visitor.
      ...(typeof agent === "string" ? { headers: { "user-agent": agent } } : {}),
    };
  }
  if (typeof out.transaction === "string") out.transaction = scrubUrl(out.transaction);
  if (typeof out.message === "string") out.message = scrubText(out.message);

  if (isDict(out.exception) && Array.isArray(out.exception.values)) {
    out.exception = {
      ...out.exception,
      values: out.exception.values.map((item: unknown) =>
        isDict(item) && typeof item.value === "string"
          ? { ...item, value: scrubText(item.value) }
          : item,
      ),
    };
  }
  if (Array.isArray(out.breadcrumbs)) {
    out.breadcrumbs = out.breadcrumbs.map((crumb: unknown) =>
      isDict(crumb) ? scrubBreadcrumb(crumb) : crumb,
    );
  }
  // Free-form attachments an integration may add (form state, request bodies).
  delete out.extra;
  if (isDict(out.contexts)) {
    // Runtime details stay (browser, OS, which route); the framework also
    // notes the requested path there, query included.
    const contexts = scrubDeep(out.contexts) as Dict;
    delete contexts.geo;
    delete contexts.culture;
    out.contexts = contexts;
  }
  return out as T;
}

/** Options every runtime starts Sentry with: errors only, nothing personal. */
export function monitoringOptions() {
  return {
    dsn: monitoringDsn(),
    sendDefaultPii: false,
    // Errors only: no performance traces, no session recordings, no logs.
    tracesSampleRate: 0,
    beforeSend: <T extends object>(event: T) => scrubEvent(event),
    beforeBreadcrumb: <T extends object>(crumb: T) => scrubBreadcrumb(crumb as Dict) as T,
  };
}
