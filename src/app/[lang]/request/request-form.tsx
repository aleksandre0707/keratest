"use client";

import { Captcha } from "@/components/captcha";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useActionState, useEffect, useMemo, useRef, useState } from "react";
import { ApplianceIcon } from "@/components/appliance-icon";
import { FormError, SubmitButton, TextField } from "@/components/auth/fields";
import { useCart, useHydrated } from "@/components/cart/store";
import { CheckIcon, PlusIcon, TrashIcon, WhatsAppIcon } from "@/components/icons";
import { ProductImage } from "@/components/product-image";
import { productName, productPath, type CatalogProduct } from "@/lib/catalog";
import { formatGel } from "@/lib/format";
import {
  MAX_CUSTOM_LENGTH,
  MAX_REQUEST_LINES,
  MAX_REQUEST_QTY,
  type Requester,
  type RequestLineInput,
} from "@/lib/request";
import { whatsappUrl } from "@/lib/store";
import { submitRequest, type RequestState } from "./actions";
import { Message } from "@/components/message";

type Line = { key: number; qty: number } & ({ productId: number } | { custom: string });

const EMPTY: Requester = { name: "", phone: "", city: "", company: "", tax_id: "", note: "" };

const clampQty = (value: number) =>
  Number.isFinite(value) ? Math.min(MAX_REQUEST_QTY, Math.max(1, Math.round(value))) : 1;

/** What the page opens with: a product, the cart, a search phrase, or one empty line. */
function startingLines(params: URLSearchParams, cart: Record<string, number>): Line[] {
  let key = 0;
  const lines: Line[] = [];
  const productId = Number(params.get("p"));
  if (Number.isSafeInteger(productId) && productId > 0) {
    lines.push({ key: key++, productId, qty: 1 });
  }
  if (params.get("from") === "cart") {
    for (const [id, qty] of Object.entries(cart).slice(0, MAX_REQUEST_LINES - 1)) {
      if (Number(id) !== productId) lines.push({ key: key++, productId: Number(id), qty });
    }
  }
  const phrase = (params.get("q") ?? "").trim().slice(0, MAX_CUSTOM_LENGTH);
  if (phrase || lines.length === 0) lines.push({ key: key++, custom: phrase, qty: 1 });
  return lines;
}

function QtyInput({
  value,
  onChange,
  label,
}: {
  value: number;
  onChange: (value: number) => void;
  label: string;
}) {
  return (
    <label className="flex shrink-0 items-center gap-2 text-[13px] text-muted">
      <span className="sr-only">რაოდენობა: {label}</span>
      <input
        type="number"
        inputMode="numeric"
        min={1}
        max={MAX_REQUEST_QTY}
        value={value}
        onChange={(event) => onChange(clampQty(event.target.valueAsNumber))}
        onFocus={(event) => event.target.select()}
        className="h-10 w-20 rounded-xl border border-line bg-white px-2 text-center text-[15px] font-semibold text-ink tabular-nums outline-none focus:border-brand"
      />
      <span aria-hidden="true">ც.</span>
    </label>
  );
}

function Sent({ kind, signedIn }: { kind: "wholesale" | "find"; signedIn: boolean }) {
  return (
    <div role="status" className="rounded-2xl border border-line bg-surface px-6 py-12 text-center">
      <span className="mx-auto flex size-14 items-center justify-center rounded-full bg-ok-soft text-ok">
        <CheckIcon className="size-7" />
      </span>
      <p className="mt-4 text-xl font-extrabold tracking-tight">მოთხოვნა მიღებულია</p>
      <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-muted">
        {kind === "find"
          ? "მოვიძიებთ და დაგიკავშირდებით მითითებულ ნომერზე — ფასით და შესაძენი ბმულით."
          : "დაგიკავშირდებით მითითებულ ნომერზე საბითუმო ფასით."}{" "}
        ჩვეულებრივ ვპასუხობთ ერთი სამუშაო დღის განმავლობაში.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-2.5">
        {signedIn && (
          <Link
            href="/account"
            className="inline-flex h-11 items-center rounded-xl bg-brand px-5 text-sm font-semibold text-white transition-colors hover:bg-brand-dark"
          >
            ჩემი მოთხოვნები
          </Link>
        )}
        <Link
          href="/"
          className="inline-flex h-11 items-center rounded-xl border border-line bg-white px-5 text-sm font-semibold transition-colors hover:border-faint/70"
        >
          კატალოგში დაბრუნება
        </Link>
        <a
          href={whatsappUrl("გამარჯობა! საიტიდან გამოვგზავნე მოთხოვნა.")}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex h-11 items-center gap-2 rounded-xl border border-line bg-white px-5 text-sm font-semibold transition-colors hover:border-faint/70"
        >
          <WhatsAppIcon className="size-4.5 text-whatsapp" />
          WhatsApp
        </a>
      </div>
    </div>
  );
}

function Form({
  initial,
  signedIn,
  firstLines,
}: {
  initial?: Partial<Requester>;
  signedIn: boolean;
  firstLines: Line[];
}) {
  const [state, action, pending] = useActionState<RequestState, FormData>(submitRequest, {});
  const [lines, setLines] = useState(firstLines);
  const nextKey = useRef(firstLines.length);
  const [products, setProducts] = useState<Map<number, CatalogProduct> | null>(null);
  const [linesError, setLinesError] = useState("");

  // Names, photos and retail prices for the product lines (display only).
  const idsKey = useMemo(
    () =>
      lines
        .flatMap((line) => ("productId" in line ? [line.productId] : []))
        .sort((a, b) => a - b)
        .join(","),
    [lines],
  );
  useEffect(() => {
    if (!idsKey) return;
    const controller = new AbortController();
    fetch(`/api/cart?ids=${idsKey}`, { signal: controller.signal })
      .then((response) => (response.ok ? response.json() : Promise.reject(response.status)))
      .then((data: { products: CatalogProduct[] }) =>
        setProducts(new Map(data.products.map((product) => [product.id, product]))),
      )
      .catch(() => {
        if (!controller.signal.aborted) setProducts(new Map());
      });
    return () => controller.abort();
  }, [idsKey]);

  if (state.sent) return <Sent kind={state.sent.kind} signedIn={signedIn} />;

  // A product that is no longer sold cannot be asked about by id.
  const shown = lines.filter(
    (line) => !("productId" in line) || !products || products.has(line.productId),
  );
  const payload = shown.flatMap((line): RequestLineInput[] =>
    "productId" in line
      ? [{ product_id: line.productId, qty: line.qty }]
      : line.custom.trim()
        ? [{ custom: line.custom.trim(), qty: line.qty }]
        : [],
  );

  const update = (key: number, change: Partial<{ qty: number; custom: string }>) => {
    setLinesError("");
    setLines((current) =>
      current.map((line) => (line.key === key ? ({ ...line, ...change } as Line) : line)),
    );
  };
  const remove = (key: number) => setLines((current) => current.filter((line) => line.key !== key));
  const errors = state.fieldErrors ?? {};
  const values = { ...EMPTY, ...initial };

  return (
    <form
      action={action}
      noValidate
      onSubmit={(event) => {
        if (payload.length === 0) {
          event.preventDefault();
          setLinesError("დაამატეთ პროდუქტი ან აღწერეთ, რა გჭირდებათ.");
        }
      }}
      className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_24rem] lg:gap-8"
    >
      <input type="hidden" name="items" value={JSON.stringify(payload)} />

      <section
        aria-labelledby="request-items"
        className="rounded-2xl border border-line p-4 sm:p-6"
      >
        <h2 id="request-items" className="text-lg font-extrabold tracking-tight">
          რა გაინტერესებთ
        </h2>
        <ul className="mt-2 divide-y divide-line">
          {shown.map((line) => {
            if ("productId" in line) {
              const product = products?.get(line.productId);
              if (!product) {
                return (
                  <li key={line.key} aria-hidden="true" className="flex animate-shimmer gap-3 py-4">
                    <div className="size-16 rounded-xl bg-surface" />
                    <div className="flex-1 space-y-2 py-1">
                      <div className="h-4 w-3/5 rounded bg-surface" />
                      <div className="h-3 w-2/5 rounded bg-surface" />
                    </div>
                  </li>
                );
              }
              const name = productName(product);
              return (
                <li
                  key={line.key}
                  data-testid="request-line"
                  className="flex flex-wrap items-center justify-end gap-3 py-4"
                >
                  <div className="relative size-16 shrink-0 overflow-hidden rounded-xl border border-line bg-surface">
                    <ApplianceIcon
                      name={product.icon}
                      className="absolute inset-0 m-auto size-1/3 text-line"
                    />
                    <ProductImage src={product.image_url} alt="" />
                  </div>
                  <div className="min-w-0 flex-1 basis-[calc(100%-5rem)] sm:basis-0">
                    <Link
                      href={productPath(product)}
                      className="text-sm leading-snug font-semibold break-words hover:text-brand"
                    >
                      {name}
                    </Link>
                    <p className="text-[13px] text-muted tabular-nums">
                      {product.sub} · საცალო {formatGel(product.price)}
                      {product.stock_status === "out" && " · ამოწურულია — მოვიძიებთ"}
                    </p>
                  </div>
                  <QtyInput
                    value={line.qty}
                    label={name}
                    onChange={(qty) => update(line.key, { qty })}
                  />
                  <button
                    type="button"
                    onClick={() => remove(line.key)}
                    aria-label={`ამოღება: ${name}`}
                    className="flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-lg text-faint transition-colors hover:bg-surface hover:text-accent-strong"
                  >
                    <TrashIcon className="size-4.5" />
                  </button>
                </li>
              );
            }
            return (
              <li
                key={line.key}
                data-testid="request-line"
                className="flex flex-wrap items-center justify-end gap-3 py-4"
              >
                <label className="min-w-0 flex-1 basis-full sm:basis-0">
                  <span className="sr-only">რა მოვიძიოთ</span>
                  <input
                    value={line.custom}
                    onChange={(event) => update(line.key, { custom: event.target.value })}
                    maxLength={MAX_CUSTOM_LENGTH}
                    placeholder="მაგ.: LG სარეცხი მანქანა, 8 კგ, თეთრი"
                    className="h-12 w-full rounded-xl border border-line bg-white px-3.5 text-[15px] outline-none placeholder:text-faint focus:border-brand"
                  />
                </label>
                <QtyInput
                  value={line.qty}
                  label={line.custom || "მოსაძიებელი"}
                  onChange={(qty) => update(line.key, { qty })}
                />
                <button
                  type="button"
                  onClick={() => remove(line.key)}
                  aria-label="ხაზის ამოღება"
                  className="flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-lg text-faint transition-colors hover:bg-surface hover:text-accent-strong"
                >
                  <TrashIcon className="size-4.5" />
                </button>
              </li>
            );
          })}
        </ul>
        {linesError && (
          <Message tone="error" variant="inline" className="mb-3">
            {linesError}
          </Message>
        )}
        {lines.length < MAX_REQUEST_LINES && (
          <button
            type="button"
            onClick={() => {
              const key = nextKey.current++;
              setLines((current) => [...current, { key, custom: "", qty: 1 }]);
            }}
            className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl border border-dashed border-line px-4 text-sm font-semibold text-brand transition-colors hover:border-brand"
          >
            <PlusIcon className="size-4" />
            სხვა მოდელის დამატება
          </button>
        )}
        <p className="mt-4 text-[13px] leading-relaxed text-faint">
          საიტზე არსებული პროდუქტის დასამატებლად გახსენით მისი გვერდი და დააჭირეთ „საბითუმო ფასის
          მოთხოვნა“.
        </p>
      </section>

      <section
        aria-labelledby="request-contact"
        className="space-y-4 rounded-2xl border border-line p-4 sm:p-6 lg:sticky lg:top-24"
      >
        <h2 id="request-contact" className="text-lg font-extrabold tracking-tight">
          საკონტაქტო მონაცემები
        </h2>
        <TextField
          label="სახელი და გვარი"
          name="name"
          autoComplete="name"
          defaultValue={values.name}
          error={errors.name}
        />
        <TextField
          label="მობილური"
          name="phone"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          placeholder="5XX XX XX XX"
          defaultValue={values.phone}
          error={errors.phone}
        />
        <TextField
          label="ქალაქი"
          name="city"
          autoComplete="address-level2"
          defaultValue={values.city}
        />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
          <TextField
            label="კომპანია"
            name="company"
            autoComplete="organization"
            defaultValue={values.company}
          />
          <TextField
            label="ს/კ ან პ/ნ"
            name="tax_id"
            inputMode="numeric"
            defaultValue={values.tax_id}
          />
        </div>
        <div>
          <label htmlFor="request-note" className="mb-1.5 block text-sm font-semibold">
            კომენტარი <span className="ml-1 font-normal text-faint">არასავალდებულო</span>
          </label>
          <textarea
            id="request-note"
            name="note"
            rows={3}
            maxLength={1000}
            placeholder="მაგ.: ვადა, ბიუჯეტი, მიწოდების ადგილი"
            className="w-full rounded-xl border border-line bg-white px-3.5 py-3 text-[15px] leading-relaxed outline-none placeholder:text-faint focus:border-brand"
          />
        </div>
        <Captcha resetOn={state} />
        <FormError>{state.error}</FormError>
        <SubmitButton pending={pending} pendingLabel="იგზავნება…">
          მოთხოვნის გაგზავნა
        </SubmitButton>
        <p className="text-center text-[13px] text-faint">
          მოთხოვნა უფასოა და არაფერს გავალდებულებთ.
        </p>
      </section>
    </form>
  );
}

export function RequestForm({
  initial,
  signedIn = false,
}: {
  initial?: Partial<Requester>;
  signedIn?: boolean;
}) {
  const hydrated = useHydrated();
  const params = useSearchParams();
  const cart = useCart();

  // The starting lines may come from the stored cart, which only the browser knows.
  if (!hydrated) {
    return (
      <div
        aria-hidden="true"
        className="grid animate-shimmer gap-5 lg:grid-cols-[minmax(0,1fr)_24rem] lg:gap-8"
      >
        <div className="h-64 rounded-2xl bg-surface" />
        <div className="h-96 rounded-2xl bg-surface" />
      </div>
    );
  }
  return (
    <Form
      // A different link into this page starts a fresh request.
      key={params.toString()}
      initial={initial}
      signedIn={signedIn}
      firstLines={startingLines(params, cart)}
    />
  );
}
