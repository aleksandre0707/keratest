import { describe, expect, it } from "vitest";
import { mailConfig } from "./mailer";

describe("mailConfig", () => {
  it("is off until both the server and the sender are set", () => {
    expect(mailConfig({})).toBeNull();
    expect(mailConfig({ SMTP_HOST: "smtp.example.com" })).toBeNull();
    expect(mailConfig({ MAIL_FROM: "კერა <orders@kera.ge>" })).toBeNull();
  });
  it("defaults to the TLS port and takes the account as given", () => {
    expect(
      mailConfig({
        SMTP_HOST: " smtp.example.com ",
        MAIL_FROM: "a@b.c",
        SMTP_USER: "u",
        SMTP_PASS: "p",
      }),
    ).toEqual({ host: "smtp.example.com", port: 465, user: "u", pass: "p", from: "a@b.c" });
    expect(
      mailConfig({ SMTP_HOST: "127.0.0.1", SMTP_PORT: "44325", MAIL_FROM: "a@b.c" }),
    ).toMatchObject({
      port: 44325,
      user: "",
    });
  });
});
