import { describe, expect, it } from "vitest";
import {
  deliverySummary,
  isTelegramChat,
  readSettingsFields,
  validateSettings,
  type SettingsFields,
} from "./admin-settings";

const fields = (over: Partial<SettingsFields> = {}): SettingsFields => ({
  free_delivery_from: "500",
  fee_tbilisi: "15",
  fee_regions: "30",
  telegram_chat_id: "",
  ...over,
});
const errorsOf = (over: Partial<SettingsFields>) => {
  const result = validateSettings(fields(over));
  return "errors" in result ? result.errors : {};
};

describe("readSettingsFields", () => {
  it("trims text and ignores anything else", () => {
    const form: Record<string, unknown> = { free_delivery_from: " 500 ", fee_tbilisi: null };
    expect(readSettingsFields((field) => form[field])).toEqual(
      fields({ fee_tbilisi: "", fee_regions: "" }),
    );
  });
});

describe("isTelegramChat", () => {
  it("accepts user ids, group ids and channel names", () => {
    for (const chat of ["123456789", "-1001234567890", "@kera_orders"]) {
      expect(isTelegramChat(chat), chat).toBe(true);
    }
  });
  it("refuses anything else", () => {
    for (const chat of ["12", "abc", "@ab", "123 456", "https://t.me/kera", "123:ABC-token"]) {
      expect(isTelegramChat(chat), chat).toBe(false);
    }
  });
});

describe("validateSettings", () => {
  it("accepts the defaults", () => {
    expect(validateSettings(fields({ telegram_chat_id: "123456789" }))).toEqual({
      save: {
        delivery: { free_delivery_from: 500, fee_tbilisi: 15, fee_regions: 30 },
        telegramChatId: "123456789",
      },
    });
  });
  it("allows free delivery and decimals", () => {
    expect(errorsOf({ fee_tbilisi: "0", fee_regions: "12,5", free_delivery_from: "0" })).toEqual(
      {},
    );
  });
  it("refuses empty, negative, absurd and non-numeric amounts", () => {
    expect(errorsOf({ fee_tbilisi: "" })).toHaveProperty("fee_tbilisi");
    expect(errorsOf({ fee_regions: "-5" })).toHaveProperty("fee_regions");
    expect(errorsOf({ fee_regions: "1001" })).toHaveProperty("fee_regions");
    expect(errorsOf({ free_delivery_from: "ბევრი" })).toHaveProperty("free_delivery_from");
  });
  it("refuses a chat id that is not one", () => {
    expect(errorsOf({ telegram_chat_id: "my chat" })).toHaveProperty("telegram_chat_id");
  });
});

describe("deliverySummary", () => {
  it("says what the customer will see", () => {
    expect(deliverySummary({ free_delivery_from: 500, fee_tbilisi: 15, fee_regions: 30 })).toBe(
      "უფასო მიწოდება 500 ₾-დან; უფრო მცირე შეკვეთაზე — თბილისი 15 ₾, რეგიონები 30 ₾.",
    );
    expect(deliverySummary({ free_delivery_from: 0, fee_tbilisi: 15, fee_regions: 30 })).toContain(
      "უფასოა",
    );
    expect(deliverySummary({ free_delivery_from: 500, fee_tbilisi: 0, fee_regions: 0 })).toBe(
      "მიწოდება ყველა შეკვეთაზე უფასოა.",
    );
  });
});
