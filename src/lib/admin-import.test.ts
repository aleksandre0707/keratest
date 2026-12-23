import { describe, expect, it } from "vitest";
import {
  csvCell,
  IMPORT_TEMPLATE,
  markupPrice,
  parseCsv,
  planImport,
  productKey,
  readMarkup,
} from "./admin-import";

describe("markup", () => {
  it("matches the database formula", () => {
    // ceil((s * (1 + %/100) + fixed) / 10) * 10 - 1, or plain rounding.
    expect(markupPrice(1000, { percent: 15, fixed: 20, round9: true })).toBe(1169);
    expect(markupPrice(1000, { percent: 15, fixed: 20, round9: false })).toBe(1170);
    expect(markupPrice(500, { percent: 15.8, fixed: 0, round9: true })).toBe(579);
    expect(markupPrice(499.5, { percent: 0, fixed: 0, round9: false })).toBe(500);
    expect(markupPrice(1000, { percent: 0, fixed: 0, round9: true })).toBe(999);
    expect(markupPrice(3, { percent: -90, fixed: -5, round9: false })).toBe(1);
  });

  it("reads the form", () => {
    const read = (data: Record<string, string>) => readMarkup((field) => data[field]);
    expect(read({ category: "big", percent: "12,5", fixed: "", round9: "on" })).toEqual({
      category: "big",
      percent: 12.5,
      fixed: 0,
      round9: true,
    });
    expect(read({ category: "", percent: "", fixed: "" })).toMatchObject({
      category: "",
      percent: 0,
      round9: false,
    });
    expect(read({ category: "toys", percent: "1" })).toHaveProperty("error");
    expect(read({ category: "", percent: "abc" })).toHaveProperty("error");
    expect(read({ category: "", percent: "900" })).toHaveProperty("error");
  });
});

describe("parseCsv", () => {
  it("handles quotes, embedded separators and line breaks", () => {
    expect(parseCsv('\ufeffa,b,c\r\n1,"x, ""y""","line1\nline2"\r\n\r\n,,\r\n2,,z')).toEqual([
      ["a", "b", "c"],
      ["1", 'x, "y"', "line1\nline2"],
      ["2", "", "z"],
    ]);
  });

  it("detects semicolons (Excel in Georgian locale) and tabs", () => {
    expect(parseCsv("brand;model;price\nBeko;B1;1299,50")).toEqual([
      ["brand", "model", "price"],
      ["Beko", "B1", "1299,50"],
    ]);
    expect(parseCsv("brand\tmodel\nLG\tF2")[1]).toEqual(["LG", "F2"]);
  });

  it("writes cells that read back the same", () => {
    const cells = ['He said "hi"', "a,b", "multi\nline", "plain", ""];
    expect(parseCsv(`${cells.map(csvCell).join(",")}\nx`)[0]).toEqual(cells);
    expect(csvCell(null)).toBe("");
    expect(csvCell(12.5)).toBe("12.5");
  });
});

describe("planImport", () => {
  const existing = new Set([productKey("Beko", "B1754FN")]);
  const plan = (csv: string) => planImport(csv, existing);

  it("accepts the template", () => {
    const result = plan(IMPORT_TEMPLATE);
    expect(result.error).toBeUndefined();
    expect(result.issues).toEqual([]);
    expect(result).toMatchObject({ add: 1, update: 0 });
    expect(result.rows[0]).toEqual({
      brand: "Beko",
      model: "RCNA406I30W",
      category: "big",
      sub: "მაცივარი",
      note: "No Frost · 362 ლ",
      price: 1299,
      old_price: 1499,
      supplier_price: 1199,
      cost: 1050,
      stock_status: "in_stock",
      warranty: "2 წელი",
      description: "პროდუქტის აღწერა",
      specs: [
        ["მოცულობა", "362 ლ"],
        ["ენერგოკლასი", "A+"],
      ],
      slug: "beko-rcna406i30w",
    });
  });

  it("updates an existing product with only the cells that are filled", () => {
    const result = plan("brand,model,price,cost,note\n beko , b1754 fn ,949,,\n");
    expect(result).toMatchObject({ add: 0, update: 1, issues: [] });
    expect(result.rows[0]).toEqual({ brand: "beko", model: "b1754 fn", price: 949 });
  });

  it("understands Georgian headers and stock names", () => {
    const result = plan(
      "ბრენდი;მოდელი;კატეგორია;ტიპი;ფასი;მარაგი\nLG;F2V5;big;სარეცხი მანქანა;1 199,90;შეკვეთით",
    );
    expect(result.issues).toEqual([]);
    expect(result.rows[0]).toMatchObject({
      price: 1199.9,
      stock_status: "order",
      sub: "სარეცხი მანქანა",
    });
  });

  it("reports bad lines by number and keeps the good ones", () => {
    const result = plan(
      [
        "brand,model,category,sub,price,old_price,stock_status,image_url,specs",
        "LG,New1,big,მაცივარი,900,,,,",
        ",NoBrand,big,x,1,,,,",
        "LG,New2,toys,x,1,,,,",
        "LG,New3,big,,500,,,,",
        "LG,New4,big,x,abc,,,,",
        "LG,New5,big,x,500,400,,,",
        "LG,New6,big,x,500,,gone,,",
        "LG,New7,big,x,500,,,http://plain.example/a.jpg,",
        "LG,New8,big,x,500,,,,no colon here",
        "lg,new1,big,x,500,,,,",
      ].join("\n"),
    );
    expect(result.rows.map((row) => row.model)).toEqual(["New1"]);
    expect(result.issues.map((issue) => issue.line)).toEqual([3, 4, 5, 6, 7, 8, 9, 10, 11]);
    expect(result.issues[8].message).toContain("მეორდება");
    expect(result.add).toBe(1);
  });

  it("refuses files it cannot use at all", () => {
    expect(plan("").error).toBeDefined();
    expect(plan("brand,model").error).toBeDefined();
    expect(plan("name,price\nx,1").error).toContain("brand");
    expect(plan(`brand,model\n${"a,b\n".repeat(1001)}`).error).toContain("1000");
  });
});
