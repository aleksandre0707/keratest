import { describe, expect, it } from "vitest";
import * as auth from "./auth";
import {
  isEmail,
  loginPath,
  MIN_PASSWORD,
  readProfile,
  readReview,
  safeNext,
  admin2faPath,
  adminNext,
  readTotpCode,
  type Profile,
  type Registration,
  type ReviewInput,
} from "./auth";
import { dictFor } from "./i18n/dict";

// The rules take their wording as an argument; most tests read the Georgian one.
const m = dictFor("ka").authErrors;
const validateLogin = (email: string, password: string) => auth.validateLogin(email, password, m);
const validateRegistration = (input: Registration) => auth.validateRegistration(input, m);
const validateNewPassword = (password: string) => auth.validateNewPassword(password, m);
const validateProfile = (profile: Profile) => auth.validateProfile(profile, m);
const validateReview = (review: ReviewInput) => auth.validateReview(review, m);
const authErrorMessage = (error: { code?: string; status?: number }) =>
  auth.authErrorMessage(error, m);

describe("adminNext", () => {
  it("stays inside the admin panel", () => {
    expect(adminNext("/admin/orders/K-1001")).toBe("/admin/orders/K-1001");
    expect(adminNext("/admin/stats?m=all")).toBe("/admin/stats?m=all");
    for (const bad of [
      "/account",
      "/administrator",
      "https://evil.example/admin",
      "//evil/admin",
      null,
    ]) {
      expect(adminNext(bad)).toBe("/admin");
    }
  });
  it("never loops back to the code page", () => {
    expect(adminNext("/admin/2fa?next=/admin/2fa")).toBe("/admin");
  });
  it("builds the address of the code page", () => {
    expect(admin2faPath()).toBe("/admin/2fa");
    expect(admin2faPath("/admin/orders")).toBe("/admin/2fa?next=%2Fadmin%2Forders");
    expect(admin2faPath("https://evil.example")).toBe("/admin/2fa");
  });
});

describe("readTotpCode", () => {
  it("accepts six digits, with or without spaces", () => {
    expect(readTotpCode("123456")).toBe("123456");
    expect(readTotpCode(" 123 456 ")).toBe("123456");
  });
  it("refuses anything else", () => {
    for (const bad of ["12345", "1234567", "12345a", "", null, 123456]) {
      expect(readTotpCode(bad)).toBeNull();
    }
  });
});

describe("safeNext", () => {
  it("keeps paths inside the site", () => {
    expect(safeNext("/checkout")).toBe("/checkout");
    expect(safeNext("/p/4-beko?x=1#reviews")).toBe("/p/4-beko?x=1#reviews");
  });

  it("refuses anything that could leave the site", () => {
    for (const bad of [
      "https://evil.example",
      "//evil.example",
      "/\\evil.example",
      "javascript:alert(1)",
      "evil",
      "/a\nb",
      "",
      null,
      undefined,
      42,
    ]) {
      expect(safeNext(bad)).toBe("/account");
    }
    expect(safeNext("//x", "/")).toBe("/");
  });
});

describe("loginPath", () => {
  it("carries the return path only when it is not the default", () => {
    expect(loginPath()).toBe("/login");
    expect(loginPath("/account")).toBe("/login");
    expect(loginPath("/p/4-beko#reviews")).toBe("/login?next=%2Fp%2F4-beko%23reviews");
  });
});

describe("validation", () => {
  it("recognises e-mail addresses", () => {
    expect(isEmail("a@b.ge")).toBe(true);
    expect(isEmail("a@b")).toBe(false);
    expect(isEmail("a b@c.ge")).toBe(false);
    expect(isEmail("")).toBe(false);
  });

  it("login needs an e-mail and a password", () => {
    expect(validateLogin("a@b.ge", "x")).toEqual({});
    expect(Object.keys(validateLogin("", ""))).toEqual(["email", "password"]);
  });

  it("registration checks every field", () => {
    const good = {
      name: "ნინო ბერიძე",
      phone: "555 12 34 56",
      email: "n@b.ge",
      password: "x".repeat(MIN_PASSWORD),
    };
    expect(validateRegistration(good)).toEqual({});
    expect(
      Object.keys(validateRegistration({ name: "ნ", phone: "12", email: "n@", password: "short" })),
    ).toEqual(["name", "phone", "email", "password"]);
  });

  it("limits password length on both ends", () => {
    expect(validateNewPassword("x".repeat(MIN_PASSWORD - 1)).password).toBeTruthy();
    expect(validateNewPassword("x".repeat(MIN_PASSWORD))).toEqual({});
    expect(validateNewPassword("x".repeat(73)).password).toBeTruthy();
  });
});

describe("authErrorMessage", () => {
  it("never leaks raw provider text", () => {
    expect(authErrorMessage({ code: "invalid_credentials" })).toContain("არასწორია");
    expect(authErrorMessage({ code: "user_already_exists" })).toContain("უკვე არსებობს");
    expect(authErrorMessage({ status: 429 })).toContain("ბევრი მცდელობა");
    expect(authErrorMessage({ code: "something_new" })).toBe("ვერ მოხერხდა. სცადეთ თავიდან.");
  });
});

describe("profile", () => {
  it("trims, cuts to length and ignores non-text values", () => {
    const profile = readProfile((field) =>
      field === "full_name"
        ? "  ნინო  "
        : field === "city"
          ? "x".repeat(500)
          : field === "phone"
            ? 5
            : undefined,
    );
    expect(profile.full_name).toBe("ნინო");
    expect(profile.city).toHaveLength(60);
    expect(profile.phone).toBe("");
    expect(profile).not.toHaveProperty("is_admin");
  });

  it("requires a name and accepts an empty or a valid phone", () => {
    const base = readProfile(() => "");
    expect(validateProfile({ ...base, full_name: "ნინო ბერიძე" })).toEqual({});
    expect(validateProfile(base).full_name).toBeTruthy();
    expect(validateProfile({ ...base, full_name: "ნინო", phone: "123" }).phone).toBeTruthy();
    expect(validateProfile({ ...base, full_name: "ნინო", phone: "555123456" })).toEqual({});
  });
});

describe("reviews", () => {
  it("needs a whole rating from 1 to 5", () => {
    expect(validateReview(readReview("5", " კარგია "))).toBeNull();
    expect(readReview("5", " კარგია ").body).toBe("კარგია");
    for (const bad of ["0", "6", "4.5", "", undefined, "abc"]) {
      expect(validateReview(readReview(bad, ""))).toBeTruthy();
    }
  });

  it("cuts very long text", () => {
    expect(readReview(3, "x".repeat(5000)).body).toHaveLength(2000);
  });
});

describe("answers in English", () => {
  const en = dictFor("en").authErrors;
  it("words mistakes and provider errors in the visitor's language", () => {
    expect(auth.validateLogin("", "", en)).toEqual({
      email: "Enter your e-mail.",
      password: "Enter your password.",
    });
    expect(auth.validateNewPassword("short", en).password).toBe(
      `The password must be at least ${MIN_PASSWORD} characters.`,
    );
    expect(auth.authErrorMessage({ code: "invalid_credentials" }, en)).toBe(
      "The e-mail or password is incorrect.",
    );
    expect(auth.authErrorMessage({ status: 429 }, en)).toContain("Too many attempts");
  });

  it("has a text for every notice, in both languages", () => {
    for (const locale of ["ka", "en"] as const) {
      expect(Object.keys(dictFor(locale).ui.notices).sort()).toEqual(
        Object.keys(auth.NOTICE_TONES).sort(),
      );
    }
  });
});
