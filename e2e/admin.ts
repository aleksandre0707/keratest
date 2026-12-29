// Shared steps for admin panel tests.
import { expect, type Page } from "@playwright/test";
import { createHmac } from "node:crypto";
import { lit, sql } from "./db";

export const field = (page: Page, label: string) =>
  page.getByLabel(label, { exact: true }).filter({ visible: true });
const unique = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
export const uniquePhone = () => `5${String(Math.floor(Math.random() * 1e8)).padStart(8, "0")}`;

/** Registers a fresh account through the site and leaves it signed in. */
export async function register(page: Page): Promise<string> {
  const email = `e2e-admin-${unique()}@example.com`;
  await page.goto("/register");
  await field(page, "სახელი და გვარი").fill("ტესტ ოპერატორი");
  await field(page, "მობილური").fill(uniquePhone());
  await field(page, "ელ. ფოსტა").fill(email);
  await field(page, "პაროლი").fill(PASSWORD);
  const sent = Date.now();
  await page.getByRole("button", { name: "ანგარიშის შექმნა" }).click();
  try {
    await expect(page).toHaveURL(/\/account$/);
  } catch (error) {
    // Say what the page showed, so a stuck sign-up can be told from a slow one.
    const main = await page
      .getByRole("main")
      .innerText()
      .catch(() => "(no main)");
    const typed = await field(page, "ელ. ფოსტა")
      .inputValue()
      .catch(() => "(no field)");
    throw new Error(
      `sign-up did not reach /account after ${Date.now() - sent} ms; url ${page.url()}; e-mail field "${typed}"; page: ${main.replace(/\s+/g, " ").slice(0, 600)}`,
      { cause: error },
    );
  }
  return email;
}

export const PASSWORD = "Test-pass-1234";

/** Admin rights are only ever granted in the database, never through the site. */
export function grantAdmin(email: string) {
  sql(`update public.profiles set is_admin = true
       where id = (select id from auth.users where email = ${lit(email)})`);
}

/** The code an authenticator app shows for this secret (RFC 6238: SHA-1, 30 s, 6 digits). */
export function totp(secret: string, at = Date.now()): string {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  let bits = "";
  for (const char of secret.replace(/=+$/, "").toUpperCase()) {
    bits += alphabet.indexOf(char).toString(2).padStart(5, "0");
  }
  const key = Buffer.from((bits.match(/.{8}/g) ?? []).map((byte) => parseInt(byte, 2)));
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(at / 30_000)));
  const mac = createHmac("sha1", key).update(counter).digest();
  const offset = mac[mac.length - 1] & 0xf;
  return String((mac.readUInt32BE(offset) & 0x7fffffff) % 1_000_000).padStart(6, "0");
}

/** Sets up an authenticator for the signed-in admin; returns its secret. */
export async function enrollSecondFactor(page: Page): Promise<string> {
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/admin\/2fa/);
  await page.getByRole("button", { name: "დაყენების დაწყება" }).click();
  const secret = (await page.getByTestId("totp-secret").innerText()).trim();
  await field(page, "კოდი აპიდან").fill(totp(secret));
  await page.getByRole("button", { name: "დადასტურება და შესვლა" }).click();
  await expect(page).toHaveURL(/\/admin\/orders/);
  return secret;
}

/** Makes the signed-in account an admin and takes it through the second factor, as a real admin would. */
export async function makeAdmin(page: Page, email: string): Promise<string> {
  grantAdmin(email);
  return enrollSecondFactor(page);
}
