import { describe, expect, it, vi } from "vitest";
import { verifyCaptcha } from "./captcha";

const answer = (body: unknown, ok = true) =>
  vi.fn(async () => ({ ok, json: async () => body }) as Response);

describe("verifyCaptcha", () => {
  it("accepts a token Cloudflare confirms, sending the secret and the visitor's address", async () => {
    const fetcher = answer({ success: true });
    expect(await verifyCaptcha("token", { secret: "s3", ip: "1.2.3.4", fetcher })).toBe("ok");
    const [url, init] = fetcher.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://challenges.cloudflare.com/turnstile/v0/siteverify");
    expect(String(init.body)).toBe("secret=s3&response=token&remoteip=1.2.3.4");
  });
  it("refuses a token Cloudflare rejects", async () => {
    const fetcher = answer({ success: false, "error-codes": ["timeout-or-duplicate"] });
    expect(await verifyCaptcha("token", { secret: "s3", fetcher })).toBe("rejected");
  });
  it("does not ask Cloudflare about an empty or absurd token", async () => {
    const fetcher = answer({ success: true });
    expect(await verifyCaptcha("", { secret: "s3", fetcher })).toBe("missing");
    expect(await verifyCaptcha("x".repeat(3000), { secret: "s3", fetcher })).toBe("missing");
    expect(fetcher).not.toHaveBeenCalled();
  });
  it("fails closed when Cloudflare cannot be reached or answers nonsense", async () => {
    expect(await verifyCaptcha("token", { secret: "s3", fetcher: answer({}, false) })).toBe(
      "unavailable",
    );
    const down = vi.fn(async () => {
      throw new Error("network");
    });
    expect(
      await verifyCaptcha("token", { secret: "s3", fetcher: down as unknown as typeof fetch }),
    ).toBe("unavailable");
    expect(await verifyCaptcha("token", { secret: "s3", fetcher: answer(null) })).toBe("rejected");
  });
});
