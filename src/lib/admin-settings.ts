// Shop settings in the admin panel: delivery prices and where notifications go.
// The fee a customer is charged is still worked out only by the database.
import { parseMoney } from "./admin-products";

export const SETTINGS_FIELDS = [
  "free_delivery_from",
  "fee_tbilisi",
  "fee_regions",
  "telegram_chat_id",
] as const;
export type SettingsField = (typeof SETTINGS_FIELDS)[number];
export type SettingsFields = Record<SettingsField, string>;
export type SettingsErrors = Partial<Record<SettingsField, string>>;

export type SettingsSave = {
  delivery: { free_delivery_from: number; fee_tbilisi: number; fee_regions: number };
  telegramChatId: string;
};

export const MAX_FEE = 1000;
export const MAX_FREE_FROM = 100_000;

export function readSettingsFields(get: (field: SettingsField) => unknown): SettingsFields {
  const fields = {} as SettingsFields;
  for (const field of SETTINGS_FIELDS) {
    const value = get(field);
    fields[field] = typeof value === "string" ? value.trim() : "";
  }
  return fields;
}

/** A user or group id (groups are negative), or a public channel's @name. */
export function isTelegramChat(value: string): boolean {
  return /^-?\d{5,20}$/.test(value) || /^@[A-Za-z][A-Za-z0-9_]{4,31}$/.test(value);
}

export function validateSettings(
  fields: SettingsFields,
): { save: SettingsSave } | { errors: SettingsErrors } {
  const errors: SettingsErrors = {};
  const money = (field: SettingsField, max: number) => {
    const value = fields[field] ? parseMoney(fields[field]) : null;
    if (value === null) errors[field] = "ჩაწერეთ თანხა (0 ან მეტი).";
    else if (value > max) errors[field] = `მაქსიმუმ ${max} ₾.`;
    return value ?? 0;
  };

  const freeFrom = money("free_delivery_from", MAX_FREE_FROM);
  const tbilisi = money("fee_tbilisi", MAX_FEE);
  const regions = money("fee_regions", MAX_FEE);
  if (fields.telegram_chat_id && !isTelegramChat(fields.telegram_chat_id)) {
    errors.telegram_chat_id = "Chat ID რიცხვია (მაგ. 123456789) ან არხის @სახელი.";
  }

  if (Object.keys(errors).length > 0) return { errors };
  return {
    save: {
      delivery: { free_delivery_from: freeFrom, fee_tbilisi: tbilisi, fee_regions: regions },
      telegramChatId: fields.telegram_chat_id,
    },
  };
}

/** What the customer will read, so the admin sees the effect before saving. */
export function deliverySummary(delivery: SettingsSave["delivery"]): string {
  const { free_delivery_from: from, fee_tbilisi: tbilisi, fee_regions: regions } = delivery;
  if (tbilisi === 0 && regions === 0) return "მიწოდება ყველა შეკვეთაზე უფასოა.";
  const fees = `თბილისი ${tbilisi} ₾, რეგიონები ${regions} ₾`;
  return from === 0
    ? "მიწოდება ყველა შეკვეთაზე უფასოა (ზღვარი 0 ₾-ია)."
    : `უფასო მიწოდება ${from} ₾-დან; უფრო მცირე შეკვეთაზე — ${fees}.`;
}
