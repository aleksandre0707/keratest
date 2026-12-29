"use client";

import { useId, useRef, useState } from "react";
import { MAX_IMAGES } from "@/lib/admin-products";
import { fitWithin, MAX_IMAGE_SIDE, MAX_UPLOAD_BYTES } from "@/lib/images";
import { uploadProductImage } from "./actions";
import { Message } from "@/components/message";

const MAX_PHOTOS = MAX_IMAGES + 1;
const SMALL_BUTTON =
  "inline-flex h-9 cursor-pointer items-center rounded-lg border border-line bg-white px-2.5 text-[13px] font-semibold transition-colors hover:border-faint/70 disabled:cursor-not-allowed disabled:opacity-50";

/**
 * Phone photos are several megabytes and far larger than any screen shows
 * them. Scale down and re-encode in the browser, so uploads are quick and
 * shoppers download a reasonable file. Anything the browser cannot decode is
 * sent as it is and judged by the server.
 */
async function shrink(file: File): Promise<Blob> {
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    const { width, height } = fitWithin(bitmap.width, bitmap.height, MAX_IMAGE_SIDE);
    const resized = width !== bitmap.width;
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    if (!context) return file;
    context.drawImage(bitmap, 0, 0, width, height);
    bitmap.close();
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/webp", 0.86),
    );
    return blob && (resized || blob.size < file.size) ? blob : file;
  } catch {
    return file;
  }
}

type Props = {
  initialMain: string;
  initialExtra: string;
  errors: { image_url?: string; images?: string };
};

/** Product photos: upload, add by link, reorder and remove. The first one is the main photo. */
export function ImageManager({ initialMain, initialExtra, errors }: Props) {
  const [urls, setUrls] = useState(() =>
    [initialMain, ...initialExtra.split(/\r?\n/)].map((url) => url.trim()).filter(Boolean),
  );
  const [busy, setBusy] = useState("");
  const [problem, setProblem] = useState("");
  const [link, setLink] = useState("");
  const picker = useRef<HTMLInputElement>(null);
  const linkId = useId();
  const full = urls.length >= MAX_PHOTOS;

  async function upload(files: File[]) {
    setProblem("");
    const room = MAX_PHOTOS - urls.length;
    const batch = files.slice(0, room);
    const failed: string[] = [];
    for (const [index, file] of batch.entries()) {
      setBusy(`იტვირთება ${index + 1} / ${batch.length}…`);
      const blob = await shrink(file);
      if (blob.size > MAX_UPLOAD_BYTES) {
        failed.push(`${file.name}: ძალიან დიდია (მაქს. 4 მბ)`);
        continue;
      }
      const data = new FormData();
      data.set("file", blob, "photo");
      try {
        const result = await uploadProductImage(data);
        if ("url" in result) setUrls((current) => [...current, result.url]);
        else failed.push(`${file.name}: ${result.error}`);
      } catch {
        failed.push(`${file.name}: ვერ აიტვირთა`);
      }
    }
    if (files.length > room) failed.push(`მაქსიმუმ ${MAX_PHOTOS} ფოტო — დანარჩენი არ აიტვირთა.`);
    setBusy("");
    setProblem(failed.join(" · "));
    if (picker.current) picker.current.value = "";
  }

  function addLink() {
    const url = link.trim();
    if (!url) return;
    if (!/^https:\/\/\S+$/.test(url)) return setProblem("ბმული უნდა იწყებოდეს https://-ით.");
    if (urls.includes(url)) return setProblem("ეს სურათი უკვე დამატებულია.");
    setProblem("");
    setUrls((current) => [...current, url]);
    setLink("");
  }

  const makeMain = (index: number) =>
    setUrls((current) => [current[index], ...current.filter((_, i) => i !== index)]);
  const remove = (index: number) => setUrls((current) => current.filter((_, i) => i !== index));

  return (
    <div className="space-y-4">
      <input type="hidden" name="image_url" value={urls[0] ?? ""} />
      <input type="hidden" name="images" value={urls.slice(1).join("\n")} />

      {urls.length === 0 ? (
        <p className="rounded-xl border border-dashed border-line bg-surface px-4 py-6 text-center text-sm text-muted">
          ფოტო ჯერ არ არის — მაღაზიაში ხატულა გამოჩნდება.
        </p>
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {urls.map((url, index) => (
            <li
              key={url}
              data-testid="product-photo"
              className="overflow-hidden rounded-xl border border-line bg-white"
            >
              <div className="relative aspect-square bg-white">
                {/* eslint-disable-next-line @next/next/no-img-element -- admin preview of an arbitrary host */}
                <img
                  src={url}
                  alt={`ფოტო ${index + 1}`}
                  loading="lazy"
                  className="absolute inset-0 size-full object-contain p-1.5"
                />
                {index === 0 && (
                  <span className="absolute top-1.5 left-1.5 rounded bg-brand px-1.5 py-0.5 text-[11px] font-bold text-white">
                    მთავარი
                  </span>
                )}
              </div>
              <div className="flex flex-wrap gap-1.5 border-t border-line p-1.5">
                {index > 0 && (
                  <button
                    type="button"
                    onClick={() => makeMain(index)}
                    aria-label={`ფოტო ${index + 1}: მთავარად`}
                    className={SMALL_BUTTON}
                  >
                    მთავარად
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => remove(index)}
                  aria-label={`ფოტო ${index + 1}: მოშორება`}
                  className={`${SMALL_BUTTON} text-accent-strong`}
                >
                  მოშორება
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <div>
        {/* The native control is in English and cannot be styled; the label acts as the button. */}
        <label
          className={`inline-flex h-11 items-center rounded-xl bg-brand px-5 text-sm font-semibold text-white transition-colors focus-within:ring-2 focus-within:ring-brand focus-within:ring-offset-2 ${
            full || busy ? "cursor-not-allowed opacity-50" : "cursor-pointer hover:bg-brand-dark"
          }`}
        >
          + ფოტოს ატვირთვა
          <input
            ref={picker}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/avif"
            multiple
            disabled={full || !!busy}
            aria-label="ფოტოების ატვირთვა"
            onChange={(event) => upload(Array.from(event.target.files ?? []))}
            className="sr-only"
          />
        </label>
        <p className="mt-1.5 text-[13px] text-faint">
          JPG, PNG, WebP ან AVIF. დიდი ფოტო ატვირთვამდე თავისით მცირდება. მაქსიმუმ {MAX_PHOTOS}{" "}
          ფოტო.
        </p>
      </div>

      <div>
        <label htmlFor={linkId} className="mb-1.5 block text-sm font-semibold">
          ან დაამატეთ ბმულით
        </label>
        <div className="flex gap-2.5">
          <input
            id={linkId}
            type="url"
            value={link}
            onChange={(event) => setLink(event.target.value)}
            onKeyDown={(event) => {
              // Enter here adds the picture; it must not submit the whole product.
              if (event.key === "Enter") {
                event.preventDefault();
                addLink();
              }
            }}
            placeholder="https://…"
            autoComplete="off"
            disabled={full}
            className="h-11 min-w-0 flex-1 rounded-xl border border-line bg-white px-3.5 text-[15px] outline-none placeholder:text-faint focus:border-brand disabled:opacity-50"
          />
          <button
            type="button"
            onClick={addLink}
            disabled={full}
            className={`${SMALL_BUTTON} h-11 px-4`}
          >
            დამატება
          </button>
        </div>
      </div>

      {busy && (
        <Message tone="info" variant="inline">
          {busy}
        </Message>
      )}
      {(problem || errors.image_url || errors.images) && (
        <Message tone="error" variant="inline">
          {problem || errors.image_url || errors.images}
        </Message>
      )}
    </div>
  );
}
