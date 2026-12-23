import { describe, expect, it } from "vitest";
import { monitoringOrigin, scrubEvent, scrubText, scrubUrl } from "./monitoring";

describe("scrubUrl", () => {
  it("drops the query and blanks one-time and personal path parts", () => {
    expect(scrubUrl("https://kera.ge/search?q=nino+555123456")).toBe("https://kera.ge/search");
    expect(scrubUrl("/offer/3f0c2a1e-9b7d-4c1a-8e2f-0123456789ab")).toBe("/offer/[id]");
    expect(scrubUrl("/order/K-1001/invoice?placed=1")).toBe("/order/[order]/invoice");
    expect(scrubUrl("/admin/orders/K-1001")).toBe("/admin/orders/[order]");
    expect(scrubUrl("/auth/confirm?token_hash=abc&type=email")).toBe("/auth/confirm");
    expect(scrubUrl("/p/12-beko-x")).toBe("/p/12-beko-x");
  });
});

describe("scrubText", () => {
  it("blanks addresses, phones and tokens, and keeps the rest readable", () => {
    expect(scrubText("Failed for nino@example.com, phone +995 598 07 96 96")).toBe(
      "Failed for [email], phone [number]",
    );
    expect(scrubText("order K-1001 has 3 items, status 42501")).toBe(
      "order K-1001 has 3 items, status 42501",
    );
  });
});

describe("scrubEvent", () => {
  const event = {
    message: "lookup failed for 555123456",
    user: { id: "u1", email: "nino@example.com", ip_address: "1.2.3.4" },
    server_name: "host-1",
    transaction: "/order/K-1001",
    extra: { form: { phone: "555123456" } },
    request: {
      method: "POST",
      url: "https://kera.ge/track?number=K-1001",
      query_string: "number=K-1001",
      cookies: { "kera-order": "secret" },
      data: { phone: "555123456" },
      headers: { cookie: "sb-token=x", "user-agent": "Firefox", "x-forwarded-for": "1.2.3.4" },
    },
    exception: { values: [{ type: "Error", value: "no profile for nino@example.com" }] },
    breadcrumbs: [
      { category: "fetch", data: { url: "/api/cart?ids=1,2", body: "{}" } },
      {
        category: "navigation",
        data: { from: "/offer/3f0c2a1e-9b7d-4c1a-8e2f-0123456789ab", to: "/order/K-1001" },
      },
      { category: "console", message: "mail to nino@example.com failed" },
    ],
    contexts: {
      geo: { city: "Tbilisi" },
      browser: { name: "Firefox" },
      nextjs: { request_path: "/api/cart?phone=555123456", router_kind: "App Router" },
    },
  };
  const clean = scrubEvent(event);
  const json = JSON.stringify(clean);

  it("removes who it happened to", () => {
    for (const secret of [
      "nino@example.com",
      "555123456",
      "1.2.3.4",
      "secret",
      "sb-token",
      "host-1",
      "Tbilisi",
      "3f0c2a1e",
    ]) {
      expect(json, secret).not.toContain(secret);
    }
    expect(json).not.toContain("K-1001");
  });

  it("keeps what is needed to fix the error", () => {
    expect(clean.request).toEqual({
      method: "POST",
      url: "https://kera.ge/track",
      headers: { "user-agent": "Firefox" },
    });
    expect(clean.exception.values[0]).toEqual({ type: "Error", value: "no profile for [email]" });
    expect(clean.transaction).toBe("/order/[order]");
    expect(clean.breadcrumbs[0]).toEqual({ category: "fetch", data: { url: "/api/cart" } });
    expect(clean.contexts).toEqual({
      browser: { name: "Firefox" },
      nextjs: { request_path: "/api/cart", router_kind: "App Router" },
    });
  });

  it("does not change the report it was given", () => {
    expect(event.user.email).toBe("nino@example.com");
    expect(event.request.cookies).toBeDefined();
  });
});

describe("monitoringOrigin", () => {
  it("reads the ingest host from the DSN and refuses anything else", () => {
    expect(monitoringOrigin("https://abc123@o1.ingest.de.sentry.io/42")).toBe(
      "https://o1.ingest.de.sentry.io",
    );
    expect(monitoringOrigin("http://k@127.0.0.1:44390/1")).toBe("http://127.0.0.1:44390");
    for (const bad of [
      "",
      "not a url",
      "http://abc@o1.ingest.sentry.io/1",
      "https://o1.ingest.sentry.io/1",
    ]) {
      expect(monitoringOrigin(bad), bad).toBe("");
    }
  });
});
