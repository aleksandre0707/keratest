import { describe, expect, it } from "vitest";
import { isSourceUrl, readSource, sourcePause, sourceShop } from "./price-source";

const EE = "https://ee.ge/macivari/bosch-kgn36-p1";
const MEGA = "https://www.megatechnica.ge/ka/product/203/x";

const eePage = (product: unknown) =>
  `<html><script id="__NEXT_DATA__" type="application/json">${JSON.stringify({
    props: { pageProps: { initialProductData: { product } } },
  })}</script></html>`;
const megaPage = (product: unknown) =>
  `<script>\n  const product = ${JSON.stringify(product)};\n</script>`;

describe("source addresses", () => {
  it("accepts only the two shops over https", () => {
    expect(isSourceUrl(EE)).toBe(true);
    expect(isSourceUrl(MEGA)).toBe(true);
    expect(isSourceUrl("http://ee.ge/x")).toBe(false);
    expect(isSourceUrl("https://ee.ge.evil.example/x")).toBe(false);
    expect(isSourceUrl("https://megatechnica.ge/x")).toBe(false);
    expect(isSourceUrl("https://ee.ge/a b")).toBe(false);
    expect(sourceShop("https://example.com/")).toBeNull();
  });

  it("waits as long as each shop asks", () => {
    expect(sourcePause(EE)).toBe(5000);
    expect(sourcePause(MEGA)).toBe(2500);
  });
});

describe("ee.ge", () => {
  it("reads the price, the crossed-out price and stock", () => {
    expect(
      readSource(EE, 200, eePage({ price: 1399.99, previousPrice: 2149.99, isInStock: true })),
    ).toEqual({
      ok: true,
      price: 1399.99,
      old_price: 2149.99,
      in_stock: true,
    });
  });

  it("ignores an earlier price that is not higher", () => {
    expect(
      readSource(EE, 200, eePage({ price: 500, previousPrice: 500, isInStock: true })),
    ).toMatchObject({
      old_price: null,
    });
  });

  it("sees a sold-out product", () => {
    expect(readSource(EE, 200, eePage({ price: 500, isInStock: false }))).toMatchObject({
      in_stock: false,
    });
    expect(
      readSource(EE, 200, eePage({ price: 500, isInStock: true, disableBuyButton: true })),
    ).toMatchObject({ in_stock: false });
  });

  it("does not guess when the page changed", () => {
    expect(readSource(EE, 200, "<html>new design</html>").ok).toBe(false);
    expect(readSource(EE, 200, eePage(undefined)).ok).toBe(false);
    expect(readSource(EE, 200, eePage({ price: 0, isInStock: true })).ok).toBe(false);
    expect(readSource(EE, 200, eePage({ price: "abc", isInStock: true })).ok).toBe(false);
  });
});

describe("megatechnica.ge", () => {
  it("takes the sale price when there is one", () => {
    expect(readSource(MEGA, 200, megaPage({ price: 849, sale_price: 499, active: "on" }))).toEqual({
      ok: true,
      price: 499,
      old_price: 849,
      in_stock: true,
    });
  });

  it("takes the list price otherwise", () => {
    expect(
      readSource(MEGA, 200, megaPage({ price: "849", sale_price: null, active: "on" })),
    ).toEqual({
      ok: true,
      price: 849,
      old_price: null,
      in_stock: true,
    });
    expect(
      readSource(MEGA, 200, megaPage({ price: 849, sale_price: 900, active: "on" })),
    ).toMatchObject({
      price: 849,
      old_price: null,
    });
  });

  it("sees a product taken off sale", () => {
    expect(readSource(MEGA, 200, megaPage({ price: 849, active: "off" }))).toMatchObject({
      in_stock: false,
    });
  });

  it("sees a product with none left", () => {
    expect(readSource(MEGA, 200, megaPage({ price: 849, active: "on", count: 0 }))).toMatchObject({
      in_stock: false,
    });
    expect(readSource(MEGA, 200, megaPage({ price: 849, active: "on", count: 3 }))).toMatchObject({
      in_stock: true,
    });
  });

  it("does not guess when the product is missing from the page", () => {
    expect(readSource(MEGA, 200, "<html></html>").ok).toBe(false);
  });
});

describe("answers that are not a page", () => {
  it("treats a removed page as a product the shop dropped", () => {
    expect(readSource(EE, 404, "")).toMatchObject({ ok: true, in_stock: false });
    expect(readSource(MEGA, 410, "")).toMatchObject({ ok: true, in_stock: false });
  });

  it("reports a block or a server error and changes nothing", () => {
    expect(readSource(EE, 403, "")).toEqual({ ok: false, error: "HTTP 403" });
    expect(readSource(MEGA, 503, "")).toEqual({ ok: false, error: "HTTP 503" });
  });
});
