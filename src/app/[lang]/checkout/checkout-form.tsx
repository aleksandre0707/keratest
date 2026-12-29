"use client";

import { Captcha } from "@/components/captcha";
import { Link } from "@/components/link";
import { LangField, useLocale } from "@/components/locale";
import { useActionState, useEffect, useId, useRef, useState, useTransition } from "react";
import { ApplianceIcon } from "@/components/appliance-icon";
import { setCartOpen, useCart, useCartView, useHydrated } from "@/components/cart/store";
import { CartIcon } from "@/components/icons";
import { ProductImage } from "@/components/product-image";
import {
  estimateDelivery,
  isTbilisi,
  linesCount,
  linesSubtotal,
  orderableLines,
  toOrderItems,
} from "@/lib/cart";
import { productName } from "@/lib/catalog";
import {
  findPayment,
  paymentGroups,
  TRANSFER,
  validateCheckout,
  type CheckoutField,
  type CheckoutMessages,
  type Customer,
  type FieldErrors,
} from "@/lib/checkout";
import { formatGel } from "@/lib/format";
import type { Dict } from "@/lib/i18n/dict";
import { fmt } from "@/lib/i18n/format";
import { localizeHref } from "@/lib/i18n/locale";
import { checkPromo, placeOrder, type PlaceOrderState } from "./actions";
import { Message } from "@/components/message";

const EMPTY_CUSTOMER: Customer = {
  name: "",
  phone: "",
  city: "",
  address: "",
  company: "",
  tax_id: "",
  email: "",
  note: "",
};

// Order in which the first invalid field is looked for, top to bottom.
const FIELD_ORDER: CheckoutField[] = ["name", "phone", "address", "email", "payment", "agree"];

const INPUT =
  "h-12 w-full rounded-xl border bg-white px-3.5 text-[15px] outline-none transition-colors placeholder:text-faint focus:border-brand";

function Field({
  label,
  error,
  optional,
  children,
}: {
  label: string;
  error?: string;
  /** The word shown after the label of a field that may stay empty. */
  optional?: string;
  children: (props: {
    id: string;
    "aria-invalid": boolean;
    "aria-describedby"?: string;
  }) => React.ReactNode;
}) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-semibold">
        {label}
        {optional && <span className="ml-1.5 font-normal text-faint">{optional}</span>}
      </label>
      {children({
        id,
        "aria-invalid": !!error,
        "aria-describedby": error ? `${id}-error` : undefined,
      })}
      {error && (
        <p id={`${id}-error`} className="mt-1.5 text-[13px] text-accent-strong">
          {error}
        </p>
      )}
    </div>
  );
}

function Step({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-line p-4 sm:p-6">
      <h2 className="mb-4 text-lg font-extrabold tracking-tight">{title}</h2>
      {children}
    </section>
  );
}

type Promo = { code: string; discount: number; itemsKey: string };

/** Profile values win only where they are filled in, so the Tbilisi default survives an empty city. */
function startingCustomer(city: string, initial?: Partial<Customer>): Customer {
  const customer = { ...EMPTY_CUSTOMER, city };
  for (const [field, value] of Object.entries(initial ?? {})) {
    if (value) customer[field as keyof Customer] = value;
  }
  return customer;
}

export function CheckoutForm({
  t,
  messages,
  initial,
  signedIn = false,
}: {
  t: Dict["checkout"];
  messages: CheckoutMessages;
  initial?: Partial<Customer>;
  signedIn?: boolean;
}) {
  const hydrated = useHydrated();
  const locale = useLocale();
  const cart = useCart();
  const view = useCartView(cart);
  const lines = orderableLines(view.lines);
  const skipped = view.lines.length - lines.length;
  const items = toOrderItems(lines);
  const itemsKey = JSON.stringify(items);

  const [customer, setCustomer] = useState(() => startingCustomer(t.defaultCity, initial));
  const [payment, setPayment] = useState(TRANSFER);
  const [agreed, setAgreed] = useState(false);
  const [localErrors, setLocalErrors] = useState<FieldErrors | null>(null);
  const [state, formAction, pending] = useActionState<PlaceOrderState, FormData>(placeOrder, {});
  const form = useRef<HTMLFormElement>(null);

  const [promoInput, setPromoInput] = useState("");
  const [promo, setPromo] = useState<Promo | null>(null);
  const [promoError, setPromoError] = useState("");
  const [checkingPromo, startPromoCheck] = useTransition();

  // A discount was computed for a specific cart; it does not carry over to a changed one.
  const appliedPromo = promo && promo.itemsKey === itemsKey ? promo : null;

  const errors: FieldErrors = localErrors ?? state.fieldErrors ?? {};
  const set = (field: keyof Customer) => (value: string) => {
    setCustomer((current) => ({ ...current, [field]: value }));
    if (errors[field]) setLocalErrors({ ...errors, [field]: undefined });
  };

  // After the server rejects the form, bring the first problem into view.
  useEffect(() => {
    if (state.fieldErrors) focusFirstError(form.current, state.fieldErrors);
  }, [state]);

  const subtotal = linesSubtotal(lines);
  const discount = Math.min(appliedPromo?.discount ?? 0, subtotal);
  const fee = view.delivery
    ? estimateDelivery(subtotal - discount, customer.city, view.delivery)
    : 0;
  const total = subtotal - discount + fee;
  const cartIsEmpty = Object.keys(cart).length === 0;

  // Until the stored cart has been read there is nothing truthful to show.
  if (!hydrated) {
    return (
      <div
        aria-hidden="true"
        className="grid animate-shimmer gap-6 lg:grid-cols-[minmax(0,1fr)_24rem] lg:gap-10"
      >
        <div className="space-y-4">
          <div className="h-56 rounded-2xl bg-surface" />
          <div className="h-56 rounded-2xl bg-surface" />
        </div>
        <div className="h-80 rounded-2xl bg-surface" />
      </div>
    );
  }

  if (cartIsEmpty || (!view.loading && lines.length === 0)) {
    return (
      <div className="rounded-2xl border border-line bg-surface px-6 py-14 text-center">
        <span className="mx-auto flex size-16 items-center justify-center rounded-full bg-white text-faint">
          <CartIcon className="size-7" />
        </span>
        <p className="mt-4 text-lg font-bold">{cartIsEmpty ? t.emptyCart : t.nothingOrderable}</p>
        <p className="mx-auto mt-1 max-w-sm text-sm text-muted">
          {cartIsEmpty ? t.emptyHint : t.soldOutHint}
        </p>
        <Link
          href="/"
          className="mt-6 inline-flex h-11 items-center rounded-xl bg-brand px-6 text-sm font-semibold text-white transition-colors hover:bg-brand-dark"
        >
          {t.toCatalog}
        </Link>
      </div>
    );
  }

  const borderFor = (field: CheckoutField) => (errors[field] ? "border-accent" : "border-line");

  return (
    <form
      ref={form}
      action={formAction}
      noValidate
      onSubmit={(event) => {
        const found = validateCheckout(customer, payment, agreed, messages);
        if (Object.keys(found).length > 0) {
          event.preventDefault();
          setLocalErrors(found);
          focusFirstError(form.current, found);
        } else {
          setLocalErrors(null);
        }
      }}
      className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_24rem] lg:gap-10"
    >
      <LangField />
      <input type="hidden" name="items" value={itemsKey} />
      <input type="hidden" name="promo" value={appliedPromo?.code ?? ""} />

      <div className="space-y-4 sm:space-y-5">
        {!signedIn && (
          <p className="rounded-xl bg-surface px-4 py-3 text-sm text-muted">
            {t.haveAccount}{" "}
            <Link
              href={`/login?next=${encodeURIComponent(localizeHref(locale, "/checkout"))}`}
              className="font-semibold text-brand hover:underline"
            >
              {t.signIn}
            </Link>{" "}
            {t.signInTail}
          </p>
        )}
        <Step title={t.contact}>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={t.name} error={errors.name}>
              {(props) => (
                <input
                  {...props}
                  name="name"
                  autoComplete="name"
                  value={customer.name}
                  onChange={(e) => set("name")(e.target.value)}
                  className={`${INPUT} ${borderFor("name")}`}
                />
              )}
            </Field>
            <Field label={t.phone} error={errors.phone}>
              {(props) => (
                <input
                  {...props}
                  name="phone"
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  placeholder="5XX XX XX XX"
                  value={customer.phone}
                  onChange={(e) => set("phone")(e.target.value)}
                  className={`${INPUT} ${borderFor("phone")}`}
                />
              )}
            </Field>
            <div className="sm:col-span-2">
              <Field label={t.email} optional={t.optional} error={errors.email}>
                {(props) => (
                  <input
                    {...props}
                    name="email"
                    type="email"
                    autoComplete="email"
                    value={customer.email}
                    onChange={(e) => set("email")(e.target.value)}
                    className={`${INPUT} ${borderFor("email")}`}
                  />
                )}
              </Field>
            </div>
          </div>
        </Step>

        <Step title={t.delivery}>
          <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
            <Field label={t.city}>
              {(props) => (
                <input
                  {...props}
                  name="city"
                  autoComplete="address-level2"
                  value={customer.city}
                  onChange={(e) => set("city")(e.target.value)}
                  className={`${INPUT} border-line`}
                />
              )}
            </Field>
            <Field label={t.address} error={errors.address}>
              {(props) => (
                <input
                  {...props}
                  name="address"
                  autoComplete="street-address"
                  placeholder={t.addressPlaceholder}
                  value={customer.address}
                  onChange={(e) => set("address")(e.target.value)}
                  className={`${INPUT} ${borderFor("address")}`}
                />
              )}
            </Field>
            <div className="sm:col-span-2">
              <Field label={t.comment} optional={t.optional}>
                {(props) => (
                  <textarea
                    {...props}
                    name="note"
                    rows={2}
                    maxLength={500}
                    placeholder={t.commentPlaceholder}
                    value={customer.note}
                    onChange={(e) => set("note")(e.target.value)}
                    className={`${INPUT} h-auto border-line py-3 leading-relaxed`}
                  />
                )}
              </Field>
            </div>
          </div>
        </Step>

        <Step title={t.payment}>
          <fieldset
            aria-describedby={errors.payment ? "payment-error" : undefined}
            className="space-y-4"
          >
            <legend className="sr-only">{t.paymentMethod}</legend>
            {paymentGroups(locale).map((group) => (
              <div key={group.title}>
                <p className="mb-2 text-[13px] font-semibold tracking-wide text-faint uppercase">
                  {group.title}
                </p>
                <div className="grid gap-2 sm:grid-cols-2">
                  {group.options.map((option) => (
                    <label
                      key={option.value}
                      className={`flex min-h-13 cursor-pointer items-center gap-3 rounded-xl border px-3.5 py-2.5 transition-colors has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand ${
                        payment === option.value
                          ? "border-brand bg-brand-soft"
                          : "border-line hover:border-faint/70"
                      }`}
                    >
                      <input
                        type="radio"
                        name="payment"
                        value={option.value}
                        checked={payment === option.value}
                        onChange={() => setPayment(option.value)}
                        className="size-4 shrink-0 accent-brand outline-none"
                      />
                      <span className="text-sm leading-snug font-semibold">
                        {option.label}
                        {option.hint && (
                          <span className="block text-[13px] font-normal text-muted">
                            {option.hint}
                          </span>
                        )}
                      </span>
                    </label>
                  ))}
                </div>
              </div>
            ))}
          </fieldset>
          {errors.payment && (
            <p id="payment-error" className="mt-2 text-[13px] text-accent-strong">
              {errors.payment}
            </p>
          )}

          {payment === TRANSFER ? (
            <div className="mt-5 border-t border-line pt-5">
              <p className="mb-4 text-sm text-muted">{t.invoiceHint}</p>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label={t.company} optional={t.optional}>
                  {(props) => (
                    <input
                      {...props}
                      name="company"
                      autoComplete="organization"
                      value={customer.company}
                      onChange={(e) => set("company")(e.target.value)}
                      className={`${INPUT} border-line`}
                    />
                  )}
                </Field>
                <Field label={t.taxId} optional={t.optional}>
                  {(props) => (
                    <input
                      {...props}
                      name="tax_id"
                      inputMode="numeric"
                      value={customer.tax_id}
                      onChange={(e) => set("tax_id")(e.target.value)}
                      className={`${INPUT} border-line`}
                    />
                  )}
                </Field>
              </div>
            </div>
          ) : (
            <p className="mt-5 border-t border-line pt-5 text-sm text-muted">
              {fmt(t.bankNext, { bank: findPayment(payment, locale)?.label ?? "" })}
            </p>
          )}
        </Step>
      </div>

      <aside className="rounded-2xl border border-line p-4 sm:p-6 lg:sticky lg:top-24">
        <div className="mb-3 flex items-baseline justify-between">
          <h2 className="text-lg font-extrabold tracking-tight">{t.yourOrder}</h2>
          <button
            type="button"
            onClick={() => setCartOpen(true)}
            className="cursor-pointer text-sm font-semibold text-brand hover:underline"
          >
            {t.change}
          </button>
        </div>

        {view.loading && lines.length === 0 ? (
          <div aria-hidden="true" className="animate-shimmer space-y-3 py-2">
            <div className="h-14 rounded-xl bg-surface" />
            <div className="h-14 rounded-xl bg-surface" />
          </div>
        ) : (
          <ul className="divide-y divide-line">
            {lines.map(({ product, qty, total: lineTotal }) => (
              <li
                key={product.id}
                data-testid="summary-line"
                className="flex items-center gap-3 py-3"
              >
                <div className="relative size-14 shrink-0 overflow-hidden rounded-lg border border-line bg-surface">
                  <ApplianceIcon
                    name={product.icon}
                    className="absolute inset-0 m-auto size-1/3 text-line"
                  />
                  <ProductImage src={product.image_url} alt="" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm leading-snug font-semibold break-words">
                    {productName(product)}
                  </p>
                  <p className="text-[13px] text-muted tabular-nums">
                    {qty} × {formatGel(product.price)}
                  </p>
                </div>
                <span className="text-sm font-bold whitespace-nowrap tabular-nums">
                  {formatGel(lineTotal)}
                </span>
              </li>
            ))}
          </ul>
        )}
        {skipped > 0 && (
          <p className="rounded-xl bg-accent-soft px-3.5 py-2.5 text-[13px] text-accent-strong">
            {t.soldOutNote}
          </p>
        )}

        <div className="mt-4 border-t border-line pt-4">
          <label htmlFor="promo-code" className="mb-1.5 block text-sm font-semibold">
            {t.promo}
          </label>
          <div className="flex gap-2">
            <input
              id="promo-code"
              value={promoInput}
              onChange={(e) => {
                setPromoInput(e.target.value);
                setPromoError("");
              }}
              onKeyDown={(e) => {
                // Enter here applies the code instead of submitting the whole order.
                if (e.key === "Enter") {
                  e.preventDefault();
                  e.currentTarget.form?.querySelector<HTMLButtonElement>("#promo-apply")?.click();
                }
              }}
              autoCapitalize="characters"
              autoComplete="off"
              maxLength={40}
              aria-describedby="promo-message"
              className={`${INPUT} h-11 min-w-0 flex-1 border-line uppercase placeholder:normal-case`}
            />
            <button
              id="promo-apply"
              type="button"
              disabled={checkingPromo || !promoInput.trim() || lines.length === 0}
              onClick={() =>
                startPromoCheck(async () => {
                  const result = await checkPromo(promoInput, items, locale);
                  if (result.ok) {
                    setPromo({ code: result.code, discount: result.discount, itemsKey });
                    setPromoError("");
                  } else {
                    setPromo(null);
                    setPromoError(result.error);
                  }
                })
              }
              className="h-11 shrink-0 cursor-pointer rounded-xl border border-line px-4 text-sm font-semibold transition-colors hover:border-faint/70 disabled:cursor-not-allowed disabled:text-faint"
            >
              {checkingPromo ? t.checking : t.apply}
            </button>
          </div>
          <div id="promo-message" aria-live="polite" className="mt-1.5 min-h-5">
            {promoError ? (
              <Message tone="error" variant="inline" role="status">
                {promoError}
              </Message>
            ) : appliedPromo ? (
              <Message tone="ok" variant="inline">
                {fmt(t.promoApplied, { code: appliedPromo.code })}
              </Message>
            ) : null}
          </div>
        </div>

        <dl className="space-y-2 border-t border-line pt-4 text-sm tabular-nums">
          <div className="flex justify-between">
            <dt className="text-muted">{fmt(t.productsN, { n: linesCount(lines) })}</dt>
            <dd data-testid="summary-subtotal">{formatGel(subtotal)}</dd>
          </div>
          {discount > 0 && (
            <div className="flex justify-between text-ok">
              <dt>{t.discount}</dt>
              <dd data-testid="summary-discount">−{formatGel(discount)}</dd>
            </div>
          )}
          <div className="flex justify-between">
            <dt className="text-muted">
              {t.delivery}
              {fee > 0 && (isTbilisi(customer.city) ? t.inTbilisi : t.inRegions)}
            </dt>
            <dd data-testid="summary-delivery">
              {!view.delivery ? "…" : fee > 0 ? formatGel(fee) : t.free}
            </dd>
          </div>
          <div className="flex items-baseline justify-between border-t border-line pt-3 text-base font-extrabold">
            <dt>{t.total}</dt>
            <dd data-testid="summary-total" className="text-2xl tracking-tight">
              {formatGel(total)}
            </dd>
          </div>
        </dl>

        <div className="mt-4">
          <label className="flex cursor-pointer items-start gap-3 text-sm leading-relaxed">
            <input
              type="checkbox"
              name="agree"
              checked={agreed}
              onChange={(e) => {
                setAgreed(e.target.checked);
                if (errors.agree) setLocalErrors({ ...errors, agree: undefined });
              }}
              aria-invalid={!!errors.agree}
              aria-describedby={errors.agree ? "agree-error" : undefined}
              className="mt-0.5 size-5 shrink-0 accent-brand"
            />
            <span>
              {t.agreeLead}{" "}
              <Link
                href="/page/terms"
                target="_blank"
                className="font-semibold text-brand hover:underline"
              >
                {t.terms}
              </Link>{" "}
              {t.and}{" "}
              <Link
                href="/page/returns"
                target="_blank"
                className="font-semibold text-brand hover:underline"
              >
                {t.returns}
              </Link>
            </span>
          </label>
          {errors.agree && (
            <p id="agree-error" className="mt-1.5 text-[13px] text-accent-strong">
              {errors.agree}
            </p>
          )}
        </div>

        {state.error && !localErrors && (
          <Message tone="error" className="mt-4">
            {state.error}
          </Message>
        )}

        <div className="mt-4 empty:hidden">
          <Captcha resetOn={state} />
        </div>

        <button
          type="submit"
          disabled={pending || view.loading}
          className="mt-4 flex h-13 w-full cursor-pointer items-center justify-center rounded-xl bg-brand text-[15px] font-semibold text-white transition-colors hover:bg-brand-dark disabled:cursor-wait disabled:opacity-70"
        >
          {pending ? t.sending : t.confirm}
        </button>
        <p className="mt-2.5 text-center text-[13px] text-faint">{t.noCod}</p>
      </aside>
    </form>
  );
}

function focusFirstError(form: HTMLFormElement | null, errors: FieldErrors): void {
  const field = FIELD_ORDER.find((name) => errors[name]);
  if (!form || !field) return;
  const element = form.querySelector<HTMLElement>(`[name="${field}"]`);
  element?.scrollIntoView({ block: "center", behavior: "smooth" });
  element?.focus({ preventScroll: true });
}
