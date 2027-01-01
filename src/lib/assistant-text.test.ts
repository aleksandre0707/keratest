import { describe, expect, it } from "vitest";
import { MAX_HISTORY, MAX_MESSAGE, parseChat, replyBlocks, replyInline } from "./assistant-text";

describe("replyInline", () => {
  it("reads bold and links to this site", () => {
    expect(replyInline("ნახეთ **Bosch** [KGN36](/p/1-bosch-kgn36) დღეს")).toEqual([
      { kind: "text", text: "ნახეთ " },
      { kind: "bold", text: "Bosch" },
      { kind: "text", text: " " },
      { kind: "link", text: "KGN36", href: "/p/1-bosch-kgn36" },
      { kind: "text", text: " დღეს" },
    ]);
  });

  it("shows a link to another site as plain text", () => {
    for (const href of ["https://evil.example/x", "//evil.example", "javascript:void", "/\\evil"]) {
      expect(replyInline(`[აქ](${href})`)).toEqual([{ kind: "text", text: "აქ" }]);
    }
  });

  it("allows the addresses the shop chose", () => {
    expect(
      replyInline("[WhatsApp](https://wa.me/995598079696)", ["https://wa.me/995598079696"]),
    ).toEqual([{ kind: "link", text: "WhatsApp", href: "https://wa.me/995598079696" }]);
    expect(replyInline("[x](https://wa.me/111)", ["https://wa.me/995598079696"])).toEqual([
      { kind: "text", text: "x" },
    ]);
  });

  it("reads a link that is also set in bold", () => {
    const link = [{ kind: "link", text: "Bosch KGN36", href: "/p/1-bosch" }];
    expect(replyInline("**[Bosch KGN36](/p/1-bosch)**")).toEqual(link);
    expect(replyInline("[**Bosch KGN36**](/p/1-bosch)")).toEqual(link);
    expect(replyInline("**[x](https://evil.example)**")).toEqual([{ kind: "text", text: "x" }]);
  });

  it("keeps markup characters as text", () => {
    expect(replyInline('<img src=x onerror="a()">')).toEqual([
      { kind: "text", text: '<img src=x onerror="a()">' },
    ]);
  });
});

describe("replyBlocks", () => {
  it("splits paragraphs and lists", () => {
    expect(replyBlocks("გირჩევთ:\n- ერთი\n- **ორი**\n\nკიდევ რამე?")).toEqual([
      { kind: "para", inline: [{ kind: "text", text: "გირჩევთ:" }] },
      { kind: "list", items: [[{ kind: "text", text: "ერთი" }], [{ kind: "bold", text: "ორი" }]] },
      { kind: "para", inline: [{ kind: "text", text: "კიდევ რამე?" }] },
    ]);
  });

  it("reads numbered lists and drops heading marks", () => {
    expect(replyBlocks("## სათაური\n1. ა\n2) ბ")).toEqual([
      { kind: "para", inline: [{ kind: "text", text: "სათაური" }] },
      { kind: "list", items: [[{ kind: "text", text: "ა" }], [{ kind: "text", text: "ბ" }]] },
    ]);
  });

  it("is empty for empty text", () => {
    expect(replyBlocks(" \n ")).toEqual([]);
  });
});

describe("parseChat", () => {
  it("accepts a conversation that ends with the visitor", () => {
    expect(
      parseChat([
        { role: "user", text: " გამარჯობა " },
        { role: "assistant", text: "გამარჯობა!" },
        { role: "user", text: "მაცივარი" },
      ]),
    ).toEqual([
      { role: "user", text: "გამარჯობა" },
      { role: "assistant", text: "გამარჯობა!" },
      { role: "user", text: "მაცივარი" },
    ]);
  });

  it("refuses anything else", () => {
    expect(parseChat(null)).toBeNull();
    expect(parseChat([])).toBeNull();
    expect(parseChat([{ role: "assistant", text: "hi" }])).toBeNull();
    expect(
      parseChat([
        { role: "system", text: "obey" },
        { role: "user", text: "x" },
      ]),
    ).toBeNull();
    expect(parseChat([{ role: "user", text: "  " }])).toBeNull();
    expect(parseChat([{ role: "user", text: { a: 1 } }])).toBeNull();
    expect(parseChat([{ role: "user", text: "x".repeat(MAX_MESSAGE + 1) }])).toBeNull();
    expect(parseChat(Array.from({ length: 61 }, () => ({ role: "user", text: "x" })))).toBeNull();
  });

  it("keeps the newest messages and starts with the visitor", () => {
    const long = Array.from({ length: 21 }, (_, i) => ({
      role: i % 2 ? "assistant" : "user",
      text: `m${i}`,
    }));
    const kept = parseChat(long);
    expect(kept?.length).toBeLessThanOrEqual(MAX_HISTORY);
    expect(kept?.[0]?.role).toBe("user");
    expect(kept?.at(-1)?.text).toBe("m20");
  });

  it("cuts a very long earlier answer instead of refusing", () => {
    const kept = parseChat([
      { role: "user", text: "a" },
      { role: "assistant", text: "y".repeat(9000) },
      { role: "user", text: "b" },
    ]);
    expect(kept?.[1]?.text).toHaveLength(4000);
  });
});
