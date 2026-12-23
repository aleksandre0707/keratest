import { describe, expect, it } from "vitest";
import { openOrderAccess, sealOrderAccess } from "./order-token";

const access = { number: "K-1001", phone: "555123456" };

describe("order access cookie", () => {
  it("opens what the server sealed", () => {
    expect(openOrderAccess(sealOrderAccess(access, "key"), "key")).toEqual(access);
  });
  it("refuses a cookie written by hand", () => {
    expect(openOrderAccess(JSON.stringify(access), "key")).toBeNull();
    const payload = Buffer.from(JSON.stringify(["K-1001", "555123456"])).toString("base64url");
    expect(openOrderAccess(`${payload}.`, "key")).toBeNull();
    expect(openOrderAccess(`${payload}.AAAA`, "key")).toBeNull();
  });
  it("refuses a sealed cookie whose order or phone was changed", () => {
    const [, signature] = sealOrderAccess(access, "key").split(".");
    const other = Buffer.from(JSON.stringify(["K-1002", "555123456"])).toString("base64url");
    expect(openOrderAccess(`${other}.${signature}`, "key")).toBeNull();
  });
  it("refuses a cookie sealed with another key, and everything when there is no key", () => {
    expect(openOrderAccess(sealOrderAccess(access, "other"), "key")).toBeNull();
    expect(openOrderAccess(sealOrderAccess(access, ""), "")).toBeNull();
    expect(openOrderAccess(undefined, "key")).toBeNull();
  });
  it("refuses sealed nonsense", () => {
    expect(
      openOrderAccess(sealOrderAccess({ number: "nope", phone: "1" }, "key"), "key"),
    ).toBeNull();
  });
});
