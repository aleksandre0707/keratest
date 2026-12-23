import { monitoringDsn } from "./monitoring";

// The browser half of error monitoring. Sentry's browser code is about a
// third of the site's own script, so it is not part of any page: it is
// fetched on its own, after the page is up, and only when a DSN is set.

type Sentry = typeof import("@sentry/nextjs");
let loading: Promise<Sentry | null> | null = null;

function load(): Promise<Sentry | null> {
  if (!monitoringDsn()) return Promise.resolve(null);
  loading ??= Promise.all([import("@sentry/nextjs"), import("./monitoring")])
    .then(([sentry, { monitoringOptions }]) => {
      sentry.init({
        ...monitoringOptions(),
        // No visit counting: a session record asks Sentry to note the visitor's IP address.
        integrations: (defaults) => defaults.filter((item) => item.name !== "BrowserSession"),
        // Not our code: browser extensions and scripts injected into the page.
        denyUrls: [
          /^chrome-extension:\/\//,
          /^moz-extension:\/\//,
          /^safari-(web-)?extension:\/\//,
        ],
      });
      return sentry;
    })
    .catch(() => null);
  return loading;
}

/** Reports an error an error boundary caught (nothing else would). */
export function reportError(error: unknown): void {
  void load().then((sentry) => sentry?.captureException(error));
}

/**
 * Called once when the page starts. Errors thrown before Sentry has arrived
 * are kept (a handful at most) and reported when it has.
 */
export function startMonitoring(): void {
  if (!monitoringDsn()) return;
  const early: unknown[] = [];
  const keep = (error: unknown) => {
    if (early.length < 5) early.push(error);
  };
  const onError = (event: ErrorEvent) => keep(event.error ?? event.message);
  const onRejection = (event: PromiseRejectionEvent) => keep(event.reason);
  window.addEventListener("error", onError);
  window.addEventListener("unhandledrejection", onRejection);

  const begin = () =>
    void load().then((sentry) => {
      // From here Sentry's own handlers are listening.
      window.removeEventListener("error", onError);
      window.removeEventListener("unhandledrejection", onRejection);
      for (const error of early) sentry?.captureException(error);
    });
  if (document.readyState === "complete") begin();
  else window.addEventListener("load", begin, { once: true });
}
