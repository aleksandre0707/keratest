import { describe, expect, it } from "vitest";
import { contentSecurityPolicy, securityHeaders } from "./security-headers";

const live = { dev: false, siteUrl: "https://kera.ge", supabaseUrl: "https://abc.supabase.co" };
const local = {
  dev: false,
  siteUrl: "http://localhost:3000",
  supabaseUrl: "http://127.0.0.1:44321",
};
const directive = (policy: string, name: string) =>
  policy.split("; ").find((part) => part.startsWith(`${name} `) || part === name);

describe("contentSecurityPolicy", () => {
  it("loads scripts only from the site and never allows eval in production", () => {
    const policy = contentSecurityPolicy(live);
    expect(directive(policy, "script-src")).toBe("script-src 'self' 'unsafe-inline'");
    expect(directive(policy, "default-src")).toBe("default-src 'self'");
    expect(directive(policy, "connect-src")).toBe("connect-src 'self'");
  });
  it("cannot be framed, rebased or posted elsewhere", () => {
    const policy = contentSecurityPolicy(live);
    for (const part of [
      "frame-ancestors 'none'",
      "object-src 'none'",
      "base-uri 'self'",
      "form-action 'self'",
    ]) {
      expect(policy).toContain(part);
    }
  });
  it("upgrades plain requests only on an https site", () => {
    expect(contentSecurityPolicy(live)).toContain("upgrade-insecure-requests");
    expect(contentSecurityPolicy(local)).not.toContain("upgrade-insecure-requests");
  });
  it("lets the local storage server show photos over http, and nothing else over http", () => {
    expect(directive(contentSecurityPolicy(local), "img-src")).toBe(
      "img-src 'self' data: blob: https: http://127.0.0.1:44321",
    );
    expect(directive(contentSecurityPolicy(live), "img-src")).toBe(
      "img-src 'self' data: blob: https:",
    );
    expect(directive(contentSecurityPolicy({ ...local, supabaseUrl: "" }), "img-src")).toBe(
      "img-src 'self' data: blob: https:",
    );
  });
  it("gives the dev tools what they need, only in dev", () => {
    const policy = contentSecurityPolicy({ ...local, dev: true });
    expect(directive(policy, "script-src")).toContain("'unsafe-eval'");
    expect(directive(policy, "connect-src")).toContain("ws:");
  });
});

describe("captcha", () => {
  it("lets in the captcha script and frame only when the captcha is on", () => {
    const on = contentSecurityPolicy({ ...live, captcha: true });
    expect(directive(on, "script-src")).toBe(
      "script-src 'self' 'unsafe-inline' https://challenges.cloudflare.com",
    );
    expect(directive(on, "frame-src")).toBe("frame-src https://challenges.cloudflare.com");
    expect(directive(contentSecurityPolicy(live), "frame-src")).toBe("frame-src 'none'");
    expect(contentSecurityPolicy(live)).not.toContain("cloudflare");
  });
});

describe("monitoring", () => {
  it("lets the browser post error reports to the one given host, and nowhere by default", () => {
    const on = contentSecurityPolicy({ ...live, monitoring: "https://o1.ingest.de.sentry.io" });
    expect(directive(on, "connect-src")).toBe("connect-src 'self' https://o1.ingest.de.sentry.io");
    expect(directive(contentSecurityPolicy(live), "connect-src")).toBe("connect-src 'self'");
  });
});

describe("securityHeaders", () => {
  const keys = (options: typeof live) => securityHeaders(options).map((header) => header.key);
  it("sends the standard set", () => {
    expect(keys(local)).toEqual([
      "Content-Security-Policy",
      "X-Content-Type-Options",
      "X-Frame-Options",
      "Referrer-Policy",
      "Permissions-Policy",
      "Cross-Origin-Opener-Policy",
    ]);
  });
  it("adds HSTS only where the site is served over https", () => {
    expect(keys(live)).toContain("Strict-Transport-Security");
    expect(keys(local)).not.toContain("Strict-Transport-Security");
  });
});
