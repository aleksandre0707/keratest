import { describe, expect, it } from "vitest";
import { MAX_STEPS, TOOLS, converse, findProducts, runTool, systemPrompt } from "./assistant";
import type { Catalogue, Turn, TurnResult } from "./assistant";
import { assistantDailyLimit, assistantMode, assistantModel } from "./assistant-config";
import { PASS_MESSAGES, openPass, sealPass } from "./assistant-pass";
import type { ChatEvent } from "./assistant-text";
import type { CatalogProduct } from "./catalog";
import type { ProductDetail } from "./product";

const product = (over: Partial<CatalogProduct>): CatalogProduct => ({
  id: 1,
  category: "big",
  sub: "მაცივარი",
  brand: "Bosch",
  model: "KGN36",
  note: "",
  price: 1500,
  old_price: null,
  image_url: "",
  icon: "",
  slug: "",
  stock_status: "in_stock",
  lead_days: null,
  ...over,
});

const PRODUCTS = [
  product({ id: 1 }),
  product({ id: 2, brand: "Samsung", model: "RB34", price: 1200, old_price: 1600 }),
  product({ id: 3, brand: "Bosch", model: "WAN24", sub: "სარეცხი მანქანა", price: 900 }),
  product({ id: 4, brand: "LG", model: "GBB", price: 800, stock_status: "out" }),
  product({
    id: 5,
    category: "clim",
    sub: "კონდიციონერი",
    brand: "Midea",
    model: "AF-12",
    price: 1100,
    stock_status: "order",
    lead_days: 5,
  }),
];

const catalogue: Catalogue = {
  products: async () => PRODUCTS,
  product: async (id) => {
    const found = PRODUCTS.find((p) => p.id === id);
    return found
      ? ({
          ...found,
          description: "აღწერა",
          warranty: "2 წელი",
          specs: [["მოცულობა", "320 ლ"]],
          images: [],
        } as ProductDetail)
      : null;
  },
};

describe("findProducts", () => {
  it("needs every word, in Georgian or English", () => {
    expect(findProducts(PRODUCTS, { query: "Bosch მაცივარი" }).products.map((p) => p.id)).toEqual([
      1,
    ]);
    expect(
      findProducts(PRODUCTS, { query: "bosch refrigerator" }).products.map((p) => p.id),
    ).toEqual([1]);
  });

  it("offers the closest products, marked partial, when no product has every word", () => {
    const result = findProducts(PRODUCTS, { query: "Bosch კონდიციონერი" });
    expect(result.partial).toBe(true);
    expect(result.products.map((p) => p.id).sort()).toEqual([1, 3, 5]);
  });

  it("finds nothing for unknown words", () => {
    expect(findProducts(PRODUCTS, { query: "ტელევიზორი" })).toMatchObject({
      total: 0,
      partial: false,
    });
  });

  it("filters by category, brand, price and stock", () => {
    expect(
      findProducts(PRODUCTS, { query: "", category: "clim" }).products.map((p) => p.id),
    ).toEqual([5]);
    expect(
      findProducts(PRODUCTS, { query: "", brand: "bosch", max_price: 1000 }).products.map(
        (p) => p.id,
      ),
    ).toEqual([3]);
    expect(
      findProducts(PRODUCTS, { query: "მაცივარი", in_stock_only: true }).products.map((p) => p.id),
    ).toEqual([1, 2]);
  });

  it("puts what cannot be bought last, unless a sort is asked for", () => {
    expect(findProducts(PRODUCTS, { query: "მაცივარი" }).products.map((p) => p.id)).toEqual([
      1, 2, 4,
    ]);
    expect(
      findProducts(PRODUCTS, { query: "მაცივარი", sort: "price_asc" }).products.map((p) => p.id),
    ).toEqual([4, 2, 1]);
    expect(findProducts(PRODUCTS, { query: "მაცივარი", sort: "discount" }).products[0]?.id).toBe(2);
  });

  it("shows at most eight and says how many there are", () => {
    const many = Array.from({ length: 20 }, (_, i) => product({ id: i + 1 }));
    expect(findProducts(many, { query: "bosch" })).toMatchObject({ total: 20 });
    expect(findProducts(many, { query: "bosch" }).products).toHaveLength(8);
  });
});

describe("runTool", () => {
  it("returns only what a product card shows", async () => {
    const data = JSON.parse(await runTool("search_products", { query: "samsung" }, catalogue));
    expect(data.products).toEqual([
      {
        id: 2,
        name: "Samsung RB34",
        type: "მაცივარი",
        type_en: expect.any(String),
        price: 1200,
        old_price: 1600,
        stock: "in_stock",
        path: expect.stringMatching(/^\/p\/2-/),
      },
    ]);
  });

  it("ignores filters it does not know", async () => {
    const data = JSON.parse(
      await runTool(
        "search_products",
        { query: "", category: "phones", sort: "random", max_price: "cheap" },
        catalogue,
      ),
    );
    expect(data.total).toBe(5);
  });

  it("gives a product's details, and says when there is none", async () => {
    const data = JSON.parse(await runTool("get_product", { id: 5 }, catalogue));
    expect(data).toMatchObject({
      id: 5,
      stock: "on_order, about 5 days",
      specifications: ["მოცულობა: 320 ლ"],
    });
    expect(JSON.parse(await runTool("get_product", { id: 99 }, catalogue)).error).toBeTruthy();
    await expect(runTool("get_product", { id: "5; drop" }, catalogue)).rejects.toThrow();
  });

  it("lists categories, types and brands", async () => {
    const data = JSON.parse(await runTool("list_catalogue", {}, catalogue));
    expect(data.categories.find((c: { id: string }) => c.id === "big").types).toEqual([
      { type: "მაცივარი", type_en: expect.any(String), count: 3 },
      { type: "სარეცხი მანქანა", type_en: expect.any(String), count: 1 },
    ]);
    expect(data.brands[0]).toEqual({ name: "Bosch", count: 2 });
  });

  it("refuses a tool it was never given", async () => {
    await expect(runTool("delete_everything", {}, catalogue)).rejects.toThrow("unknown tool");
    expect(TOOLS.map((tool) => tool.name)).toEqual([
      "search_products",
      "get_product",
      "list_catalogue",
    ]);
  });
});

describe("systemPrompt", () => {
  const delivery = { freeDeliveryFrom: 500, feeTbilisi: 15, feeRegions: 30 };

  it("carries the shop's delivery prices and the page language", () => {
    const text = systemPrompt("en", delivery);
    expect(text).toContain("free for orders from 500 GEL");
    expect(text).toContain("15 GEL in Tbilisi");
    expect(text).toContain("is in English");
    expect(systemPrompt("ka", delivery)).toContain("is in Georgian");
  });

  it("is the same text every time, so the API can cache it", () => {
    expect(systemPrompt("ka", delivery)).toBe(systemPrompt("ka", delivery));
  });
});

const say = (text: string): TurnResult => ({
  stop_reason: "end_turn",
  content: [{ type: "text", text, citations: null }],
});
const call = (name: string, input: unknown): TurnResult => ({
  stop_reason: "tool_use",
  content: [{ type: "tool_use", id: `call_${name}`, name, input }] as TurnResult["content"],
});

async function run(turn: Turn) {
  const events: ChatEvent[] = [];
  await converse({
    history: [{ role: "user", text: "მაცივარი მინდა" }],
    turn,
    catalogue,
    emit: (event) => events.push(event),
  });
  return events;
}

describe("converse", () => {
  it("passes the answer on as it is written", async () => {
    const events = await run(async (_messages, onText) => {
      onText("გამარ");
      onText("ჯობა");
      return say("გამარჯობა");
    });
    expect(events).toEqual([{ t: "text", v: "გამარ" }, { t: "text", v: "ჯობა" }, { t: "done" }]);
  });

  it("looks things up, then answers with what it found", async () => {
    const seen: unknown[] = [];
    let step = 0;
    const events = await run(async (messages, onText) => {
      seen.push(structuredClone(messages));
      if (step++ === 0) return call("search_products", { query: "samsung" });
      onText("Samsung RB34");
      return say("Samsung RB34");
    });
    expect(events).toEqual([
      { t: "status", v: "looking" },
      { t: "text", v: "Samsung RB34" },
      { t: "done" },
    ]);
    const second = seen[1] as { role: string; content: { type: string; content: string }[] }[];
    expect(second).toHaveLength(3);
    expect(second[1]?.role).toBe("assistant");
    expect(second[2]?.content[0]?.type).toBe("tool_result");
    expect(JSON.parse(second[2]?.content[0]?.content ?? "{}").products[0].name).toBe(
      "Samsung RB34",
    );
  });

  it("tells the model when a look-up was wrong instead of failing", async () => {
    let step = 0;
    let result: unknown;
    await run(async (messages, onText) => {
      if (step++ === 0) return call("drop_tables", {});
      result = messages[2]?.content;
      onText("ok");
      return say("ok");
    });
    expect(result).toEqual([
      {
        type: "tool_result",
        tool_use_id: "call_drop_tables",
        content: "unknown tool: drop_tables",
        is_error: true,
      },
    ]);
  });

  it("separates text written before a look-up from the answer after it", async () => {
    let step = 0;
    const events = await run(async (_messages, onText) => {
      if (step++ === 0) {
        onText("ვნახავ.");
        return call("list_catalogue", {});
      }
      onText("აი.");
      return say("აი.");
    });
    expect(events.filter((e) => e.t === "text").map((e) => e.v)).toEqual(["ვნახავ.", "\n\nაი."]);
  });

  it("stops a model that never stops looking", async () => {
    let turns = 0;
    const events = await run(async () => {
      turns++;
      return call("list_catalogue", {});
    });
    expect(turns).toBe(MAX_STEPS);
    expect(events.at(-1)).toEqual({ t: "error", v: "failed" });
  });

  it("reports a refusal and an empty answer as errors", async () => {
    expect(await run(async () => ({ stop_reason: "refusal", content: [] }))).toEqual([
      { t: "error", v: "refused" },
    ]);
    expect(await run(async () => say(""))).toEqual([{ t: "error", v: "failed" }]);
  });

  it("runs no look-up from a reply that did not end in one", async () => {
    let looked = false;
    const spying: Catalogue = { ...catalogue, products: async () => ((looked = true), PRODUCTS) };
    const events: ChatEvent[] = [];
    await converse({
      history: [{ role: "user", text: "x" }],
      catalogue: spying,
      emit: (event) => events.push(event),
      turn: async () => ({ ...call("search_products", { query: "" }), stop_reason: "max_tokens" }),
    });
    expect(looked).toBe(false);
    expect(events).toEqual([{ t: "error", v: "failed" }]);
  });
});

describe("chat pass", () => {
  const key = "k".repeat(32);

  it("opens what this server sealed", () => {
    expect(openPass(sealPass({ exp: 2000, used: 3 }, key), key, 1000)).toEqual({
      exp: 2000,
      used: 3,
    });
  });

  it("refuses a forged, expired or used-up pass", () => {
    const sealed = sealPass({ exp: 2000, used: 3 }, key);
    expect(openPass(sealed.replace("-3.", "-0."), key, 1000)).toBeNull();
    expect(openPass(sealed, "another key", 1000)).toBeNull();
    expect(openPass(sealed, key, 2000)).toBeNull();
    expect(openPass(sealPass({ exp: 2000, used: PASS_MESSAGES }, key), key, 1000)).toBeNull();
    expect(openPass(undefined, key, 1000)).toBeNull();
    expect(openPass("2000-0", key, 1000)).toBeNull();
  });
});

describe("assistant settings", () => {
  it("is off until a key is set", () => {
    expect(assistantMode({})).toBe("off");
    expect(assistantMode({ ANTHROPIC_API_KEY: "key" })).toBe("live");
  });

  it("never runs the stand-in in production", () => {
    expect(assistantMode({ ASSISTANT_FAKE: "1" })).toBe("fake");
    expect(assistantMode({ ASSISTANT_FAKE: "1", VERCEL_ENV: "production" })).toBe("off");
  });

  it("falls back to sensible values", () => {
    expect(assistantModel({})).toBe("claude-opus-5-6");
    expect(assistantModel({ ASSISTANT_MODEL: " claude-haiku-5-5 " })).toBe("claude-haiku-5-5");
    expect(assistantDailyLimit({})).toBe(300);
    expect(assistantDailyLimit({ ASSISTANT_DAILY_LIMIT: "50" })).toBe(50);
    expect(assistantDailyLimit({ ASSISTANT_DAILY_LIMIT: "-1" })).toBe(300);
  });
});
