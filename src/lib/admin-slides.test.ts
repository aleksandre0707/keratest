import { describe, expect, it } from "vitest";
import {
  EMPTY_SLIDE,
  isSitePath,
  readSlideFields,
  slideToFields,
  slideUploadPath,
  validateSlide,
} from "./admin-slides";

const https = (url: string) => url.startsWith("https://");
const good = { ...EMPTY_SLIDE, title: "ზამთრის ფასდაკლება", href: "/c/clim" };

describe("isSitePath", () => {
  it("accepts paths inside the site", () => {
    for (const path of ["/", "/c/big", "/c/big?sub=მაცივარი", "/p/12-beko", "/search?q=a"]) {
      expect(isSitePath(path)).toBe(true);
    }
  });
  it("refuses anything that could leave the site", () => {
    for (const path of [
      "",
      "c/big",
      "https://evil.example",
      "//evil.example",
      "/\\evil.example",
      "/a b",
      "/a\\b",
      "/a\nb",
      "javascript:alert(1)",
      "/" + "a".repeat(300),
    ]) {
      expect(isSitePath(path)).toBe(false);
    }
  });
});

describe("readSlideFields", () => {
  it("trims text and treats a missing checkbox as off", () => {
    const fields = readSlideFields((field) => (field === "title" ? "  სათაური " : undefined));
    expect(fields.title).toBe("სათაური");
    expect(fields.active).toBe("");
    expect(fields.sort).toBe("0");
  });
});

describe("validateSlide", () => {
  it("builds a row from a filled form", () => {
    expect(validateSlide({ ...good, label: "აქცია", sort: "-2" }, https)).toEqual({
      row: {
        label: "აქცია",
        title: "ზამთრის ფასდაკლება",
        note: "",
        href: "/c/clim",
        image_url: "",
        sort: -2,
        active: true,
      },
    });
  });
  it("keeps a slide hidden when the box is not ticked", () => {
    const result = validateSlide({ ...good, active: "" }, https);
    expect("row" in result && result.row.active).toBe(false);
  });
  it("asks for a title and an address", () => {
    const result = validateSlide({ ...EMPTY_SLIDE }, https);
    expect("errors" in result && Object.keys(result.errors).sort()).toEqual(["href", "title"]);
  });
  it("refuses an outside address, a bad picture and a bad order", () => {
    const result = validateSlide(
      { ...good, href: "https://evil.example", image_url: "http://x/y.png", sort: "1.5" },
      https,
    );
    expect("errors" in result && Object.keys(result.errors).sort()).toEqual([
      "href",
      "image_url",
      "sort",
    ]);
  });
  it("refuses oversized text", () => {
    const result = validateSlide(
      { ...good, title: "ა".repeat(81), label: "ა".repeat(41), note: "ა".repeat(161) },
      https,
    );
    expect("errors" in result && Object.keys(result.errors).sort()).toEqual([
      "label",
      "note",
      "title",
    ]);
  });
});

describe("slideToFields", () => {
  it("round-trips through validation", () => {
    const row = {
      label: "აქცია",
      title: "სათაური",
      note: "ტექსტი",
      href: "/c/big",
      image_url: "https://example.com/a.png",
      sort: 3,
      active: false,
    };
    expect(validateSlide(slideToFields(row), https)).toEqual({ row });
  });
});

describe("slideUploadPath", () => {
  const base = "http://127.0.0.1:44321/storage/v1/object/public/product-images";
  const name = "0f8fad5b-d9cb-469f-a165-70867728950e.webp";
  it("finds an uploaded slide picture", () => {
    expect(slideUploadPath(`${base}/slides/${name}`, base)).toBe(`slides/${name}`);
  });
  it("ignores links, product photos and odd names", () => {
    expect(slideUploadPath("https://example.com/a.png", base)).toBeNull();
    expect(slideUploadPath(`${base}/products/${name}`, base)).toBeNull();
    expect(slideUploadPath(`${base}/slides/../products/${name}`, base)).toBeNull();
    expect(slideUploadPath(`${base}/slides/${name}`, "")).toBeNull();
  });
});
