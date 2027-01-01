"use client";

import Link from "next/link";
import { useActionState, useId } from "react";
import { FormError, TextField } from "@/components/auth/fields";
import {
  PRODUCT_ICONS,
  STOCK_OPTIONS,
  type ProductErrors,
  type ProductFields,
} from "@/lib/admin-products";
import { CATEGORIES } from "@/lib/store";
import { saveProduct, type ProductState } from "./actions";
import { ImageManager } from "./image-manager";
import { Message } from "@/components/message";

const CONTROL =
  "w-full rounded-xl border bg-white px-3.5 text-[15px] outline-none transition-colors placeholder:text-faint focus:border-brand";

function Select({
  label,
  name,
  value,
  error,
  options,
}: {
  label: string;
  name: string;
  value: string;
  error?: string;
  options: readonly { id: string; label: string }[];
}) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-semibold">
        {label}
      </label>
      <select
        id={id}
        name={name}
        defaultValue={value}
        aria-invalid={!!error}
        className={`${CONTROL} h-12 ${error ? "border-accent" : "border-line"}`}
      >
        {options.map((option) => (
          <option key={option.id} value={option.id}>
            {option.label}
          </option>
        ))}
      </select>
      {error && <p className="mt-1.5 text-[13px] text-accent-strong">{error}</p>}
    </div>
  );
}

function Area({
  label,
  name,
  value,
  error,
  hint,
  rows,
  placeholder,
}: {
  label: string;
  name: string;
  value: string;
  error?: string;
  hint?: string;
  rows: number;
  placeholder?: string;
}) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-semibold">
        {label}
      </label>
      <textarea
        id={id}
        name={name}
        rows={rows}
        defaultValue={value}
        placeholder={placeholder}
        aria-invalid={!!error}
        aria-describedby={error ? `${id}-error` : hint ? `${id}-hint` : undefined}
        className={`${CONTROL} block py-2.5 leading-relaxed ${error ? "border-accent" : "border-line"}`}
      />
      {error ? (
        <p id={`${id}-error`} className="mt-1.5 text-[13px] text-accent-strong">
          {error}
        </p>
      ) : (
        hint && (
          <p id={`${id}-hint`} className="mt-1.5 text-[13px] text-faint">
            {hint}
          </p>
        )
      )}
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <fieldset className="rounded-2xl border border-line p-4 sm:p-6">
      <legend className="px-1.5 text-lg font-extrabold tracking-tight">{title}</legend>
      <div className="space-y-4">{children}</div>
    </fieldset>
  );
}

type Props = {
  productId: number | null;
  initial: ProductFields;
  subs: string[];
  brands: string[];
};

export function ProductForm({ productId, initial, subs, brands }: Props) {
  const [state, action, pending] = useActionState<ProductState, FormData>(saveProduct, {});
  const fields = state.fields ?? initial;
  const errors: ProductErrors = state.errors ?? {};
  const errorCount = Object.keys(errors).length;

  return (
    <form action={action} noValidate className="space-y-5">
      {productId !== null && <input type="hidden" name="id" value={productId} />}
      <datalist id="product-subs">
        {subs.map((sub) => (
          <option key={sub} value={sub} />
        ))}
      </datalist>
      <datalist id="product-brands">
        {brands.map((brand) => (
          <option key={brand} value={brand} />
        ))}
      </datalist>

      <div className="grid items-start gap-5 lg:grid-cols-2">
        <Section title="ძირითადი">
          <div className="grid gap-4 sm:grid-cols-2">
            <Select
              label="კატეგორია"
              name="category"
              value={fields.category}
              error={errors.category}
              options={CATEGORIES.map((category) => ({ id: category.id, label: category.name }))}
            />
            <TextField
              label="ტიპი"
              name="sub"
              list="product-subs"
              defaultValue={fields.sub}
              error={errors.sub}
              placeholder="მაგ.: მაცივარი"
              autoComplete="off"
              required
            />
            <TextField
              label="ბრენდი"
              name="brand"
              list="product-brands"
              defaultValue={fields.brand}
              error={errors.brand}
              autoComplete="off"
              required
            />
            <TextField
              label="მოდელი"
              name="model"
              defaultValue={fields.model}
              error={errors.model}
              autoComplete="off"
              required
            />
          </div>
          <TextField
            label="მოკლე აღწერა"
            name="note"
            defaultValue={fields.note}
            error={errors.note}
            hint="ჩანს ბარათზე, მაგ.: 1000 ბრუნი · A+++"
            autoComplete="off"
          />
          <label className="flex cursor-pointer items-center gap-2.5 text-[15px] font-semibold">
            <input
              type="checkbox"
              name="active"
              defaultChecked={fields.active}
              className="size-5 accent-brand"
            />
            ჩანს საიტზე
          </label>
        </Section>

        <Section title="ფასი და მარაგი">
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              label="ფასი, ₾"
              name="price"
              inputMode="decimal"
              defaultValue={fields.price}
              error={errors.price}
              autoComplete="off"
              required
            />
            <TextField
              label="ძველი ფასი, ₾"
              name="old_price"
              inputMode="decimal"
              defaultValue={fields.old_price}
              error={errors.old_price}
              hint="ჩანს გადახაზულად"
              autoComplete="off"
            />
            <TextField
              label="თვითღირებულება, ₾"
              name="cost"
              inputMode="decimal"
              defaultValue={fields.cost}
              error={errors.cost}
              hint="მყიდველი ვერ ხედავს"
              autoComplete="off"
            />
            <TextField
              label="მომწოდებლის ფასი, ₾"
              name="supplier_price"
              inputMode="decimal"
              defaultValue={fields.supplier_price}
              error={errors.supplier_price}
              hint="მყიდველი ვერ ხედავს"
              autoComplete="off"
            />
            <div className="sm:col-span-2">
              <TextField
                label="წყაროს ბმული (ფასის ავტომატური განახლება)"
                name="source_url"
                inputMode="url"
                defaultValue={fields.source_url}
                error={errors.source_url}
                hint="პროდუქტის გვერდი ee.ge-ზე ან megatechnica.ge-ზე. ფასი, ძველი ფასი და მარაგი დღეში ოთხჯერ იქიდან ახლდება და ხელით ჩაწერილს ცვლის. ცარიელი — ფასს თქვენ მართავთ. მყიდველი ბმულს ვერ ხედავს."
                autoComplete="off"
              />
            </div>
            <Select
              label="მარაგი"
              name="stock_status"
              value={fields.stock_status}
              error={errors.stock_status}
              options={STOCK_OPTIONS}
            />
            <TextField
              label="მიწოდების ვადა, დღე"
              name="lead_days"
              inputMode="numeric"
              defaultValue={fields.lead_days}
              error={errors.lead_days}
              hint="მხოლოდ „შეკვეთით“ პროდუქტზე"
              autoComplete="off"
            />
          </div>
          <TextField
            label="გარანტია"
            name="warranty"
            defaultValue={fields.warranty}
            error={errors.warranty}
            placeholder="მაგ.: 2 წელი"
            autoComplete="off"
          />
        </Section>

        <Section title="ფოტოები">
          <ImageManager
            initialMain={initial.image_url}
            initialExtra={initial.images}
            errors={errors}
          />
          <Select
            label="ხატულა ფოტოს არქონისას"
            name="icon"
            value={fields.icon}
            error={errors.icon}
            options={PRODUCT_ICONS}
          />
        </Section>

        <Section title="გვერდის მისამართი და რიგი">
          <TextField
            label="მისამართი (slug)"
            name="slug"
            defaultValue={fields.slug}
            error={errors.slug}
            hint="ცარიელი — ავტომატურად ბრენდიდან და მოდელიდან"
            placeholder="beko-b1754fn"
            autoComplete="off"
          />
          <TextField
            label="რიგი კატეგორიაში"
            name="sort"
            inputMode="numeric"
            defaultValue={fields.sort}
            error={errors.sort}
            hint="მცირე რიცხვი — უფრო ზემოთ"
            autoComplete="off"
          />
        </Section>
      </div>

      <Section title="პროდუქტის გვერდის ტექსტი">
        <div className="grid gap-4 lg:grid-cols-2">
          <Area
            label="აღწერა"
            name="description"
            rows={9}
            value={fields.description}
            error={errors.description}
            hint="აბზაცები გამოყავით ცარიელი ხაზით"
          />
          <Area
            label="მახასიათებლები"
            name="specs"
            rows={9}
            value={fields.specs}
            error={errors.specs}
            hint="თითო ხაზზე „დასახელება: მნიშვნელობა“"
            placeholder={"მოცულობა: 350 ლ\nენერგოკლასი: A++\nზომა: 60×65×185 სმ"}
          />
        </div>
      </Section>

      <div className="sticky bottom-0 z-10 -mx-4 border-t border-line bg-white/95 px-4 py-3 backdrop-blur sm:mx-0 sm:rounded-2xl sm:border sm:px-5">
        {state.error && <FormError>{state.error}</FormError>}
        {errorCount > 0 && (
          <Message tone="error" variant="inline" className="mb-2">
            გასასწორებელია {errorCount} ველი — იხილეთ ზემოთ.
          </Message>
        )}
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="submit"
            disabled={pending}
            className="h-12 cursor-pointer rounded-xl bg-brand px-7 text-[15px] font-semibold text-white transition-colors hover:bg-brand-dark disabled:cursor-not-allowed disabled:opacity-50"
          >
            {pending ? "ინახება…" : productId === null ? "პროდუქტის დამატება" : "შენახვა"}
          </button>
          <Link href="/admin/products" className="text-sm font-semibold text-muted hover:text-ink">
            სიაში დაბრუნება
          </Link>
          {state.saved && !pending && (
            <Message tone="ok" variant="inline">
              შენახულია
            </Message>
          )}
        </div>
      </div>
    </form>
  );
}
