import { describe, expect, it } from "vitest";
import { fitWithin, productImageBase, sniffImage, formatBytes, unusedImages } from "./images";

const bytes = (...head: number[]) => Uint8Array.from([...head, ...new Array(16).fill(0)]);
const text = (value: string) => [...value].map((char) => char.charCodeAt(0));

describe("sniffImage", () => {
  it("recognises the four accepted formats by their first bytes", () => {
    expect(sniffImage(bytes(0xff, 0xd8, 0xff, 0xe0))?.mime).toBe("image/jpeg");
    expect(sniffImage(bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a))?.ext).toBe("png");
    expect(sniffImage(bytes(...text("RIFF"), 1, 2, 3, 4, ...text("WEBP")))?.ext).toBe("webp");
    expect(sniffImage(bytes(0, 0, 0, 28, ...text("ftypavif")))?.ext).toBe("avif");
  });

  it("refuses everything else, whatever it is called", () => {
    expect(
      sniffImage(Uint8Array.from(text("<svg xmlns='http://www.w3.org/2000/svg'>"))),
    ).toBeNull();
    expect(sniffImage(Uint8Array.from(text("<!doctype html><script>")))).toBeNull();
    expect(sniffImage(bytes(...text("GIF89a")))).toBeNull();
    expect(sniffImage(bytes(...text("RIFF"), 1, 2, 3, 4, ...text("WAVE")))).toBeNull();
    expect(sniffImage(new Uint8Array(3))).toBeNull();
  });
});

describe("helpers", () => {
  it("builds the bucket's public address", () => {
    expect(productImageBase("https://abc.supabase.co/")).toBe(
      "https://abc.supabase.co/storage/v1/object/public/product-images",
    );
  });

  it("scales down keeping proportions and never up", () => {
    expect(fitWithin(4000, 3000, 1600)).toEqual({ width: 1600, height: 1200 });
    expect(fitWithin(900, 3000, 1600)).toEqual({ width: 480, height: 1600 });
    expect(fitWithin(800, 600, 1600)).toEqual({ width: 800, height: 600 });
  });
});

describe("unusedImages", () => {
  const base = "https://x.supabase.co/storage/v1/object/public/product-images";
  const now = Date.parse("2026-12-25T12:00:00Z");
  const image = (path: string, createdAt: string) => ({ path, createdAt, bytes: 1000 });

  it("keeps photos a product shows and photos uploaded in the last day", () => {
    const stored = [
      image("products/used.webp", "2026-12-01T00:00:00Z"),
      image("products/old.webp", "2026-12-01T00:00:00Z"),
      image("products/fresh.webp", "2026-12-25T11:00:00Z"),
    ];
    const urls = [`${base}/products/used.webp`, "https://technoshop.ge/a.jpg"];
    expect(unusedImages(stored, urls, base, now).map((i) => i.path)).toEqual(["products/old.webp"]);
  });
  it("does not mistake a similar address on another host for a use", () => {
    const stored = [image("products/a.webp", "2026-12-01T00:00:00Z")];
    expect(unusedImages(stored, ["https://evil.example/products/a.webp"], base, now)).toHaveLength(
      1,
    );
  });
});

describe("formatBytes", () => {
  it("is readable", () => {
    expect(formatBytes(500)).toBe("1 კბ");
    expect(formatBytes(250_000)).toBe("244 კბ");
    expect(formatBytes(3_500_000)).toBe("3.3 მბ");
  });
});
