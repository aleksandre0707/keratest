// Shared steps for admin panel tests.
import { expect, type Page } from "@playwright/test";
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
  await field(page, "პაროლი").fill("Test-pass-1234");
  await page.getByRole("button", { name: "ანგარიშის შექმნა" }).click();
  await expect(page).toHaveURL(/\/account$/);
  return email;
}

/** Admin rights are only ever granted in the database, never through the site. */
export function makeAdmin(email: string) {
  sql(`update public.profiles set is_admin = true
       where id = (select id from auth.users where email = ${lit(email)})`);
}
