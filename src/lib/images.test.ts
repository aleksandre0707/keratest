import { describe, expect, it } from "vitest";
import { fitWithin, productImageBase, sniffImage } from "./images";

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
