"use client";

import Link from "next/link";
import { useActionState, useState, useTransition } from "react";
import { FormError, TextField } from "@/components/auth/fields";
import { Message } from "@/components/message";
import { EMPTY_SLIDE, type SlideFields } from "@/lib/admin-slides";
import { saveSlide, uploadSlideImage, type SlideFormState } from "./actions";

/** With `editing`, the form changes that slide; without it, it adds a new one. */
export function SlideForm({ editing }: { editing?: { id: number; fields: SlideFields } }) {
  const [state, action, pending] = useActionState<SlideFormState, FormData>(saveSlide, {});
  // After a failed attempt keep what was typed; after adding a slide start clean.
  const fields = state.fields ?? editing?.fields ?? EMPTY_SLIDE;
  const errors = state.errors ?? {};

  return (
    // Remounted after each answer, so the fields show what the server kept.
    <Fields
      key={state.created ? `done-${state.created}` : JSON.stringify(fields)}
      slideId={editing?.id}
      fields={fields}
      errors={errors}
      state={state}
      action={action}
      pending={pending}
    />
  );
}

function Fields({
  slideId,
  fields,
  errors,
  state,
  action,
  pending,
}: {
  slideId?: number;
  fields: SlideFields;
  errors: NonNullable<SlideFormState["errors"]>;
  state: SlideFormState;
  action: (data: FormData) => void;
  pending: boolean;
}) {
  const [image, setImage] = useState(fields.image_url);
  const [problem, setProblem] = useState("");
  const [uploading, startUpload] = useTransition();

  const upload = (file: File | undefined) => {
    if (!file) return;
    setProblem("");
    startUpload(async () => {
      const data = new FormData();
      data.set("file", file);
      const result = await uploadSlideImage(data);
      if ("error" in result) setProblem(result.error);
      else setImage(result.url);
    });
  };

  return (
    <form action={action} noValidate className="space-y-4">
      {slideId !== undefined && <input type="hidden" name="id" value={slideId} />}
      <TextField
        label="სათაური"
        name="title"
        defaultValue={fields.title}
        error={errors.title}
        placeholder="მაგ.: ზამთრის ფასდაკლება"
        maxLength={80}
        autoComplete="off"
        required
      />
      <TextField
        label="ზედა წარწერა"
        name="label"
        defaultValue={fields.label}
        error={errors.label}
        hint="პატარა ტექსტი სათაურის ზემოთ, მაგ.: აქცია"
        maxLength={40}
        autoComplete="off"
      />
      <TextField
        label="ქვედა ტექსტი"
        name="note"
        defaultValue={fields.note}
        error={errors.note}
        hint="ერთი ხაზი სათაურის ქვეშ"
        maxLength={160}
        autoComplete="off"
      />
      <TextField
        label="სად გადავიდეს"
        name="href"
        defaultValue={fields.href}
        error={errors.href}
        placeholder="/c/big"
        hint="მისამართი საიტის შიგნით: კატეგორია (/c/big), პროდუქტი (/p/…) ან ძებნა (/search?q=…)"
        maxLength={300}
        autoComplete="off"
        spellCheck={false}
        required
      />

      <div>
        <p className="mb-1.5 text-sm font-semibold">სურათი</p>
        <div className="flex items-center gap-3">
          <span className="flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-surface text-[11px] text-faint">
            {image ? (
              // The address is the admin's own upload or an https link.
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={image}
                alt=""
                referrerPolicy="no-referrer"
                className="size-full object-contain mix-blend-multiply"
              />
            ) : (
              "არ არის"
            )}
          </span>
          <label className="inline-flex h-11 cursor-pointer items-center rounded-xl border border-line bg-white px-4 text-sm font-semibold transition-colors focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-logo hover:border-brand hover:text-brand">
            {uploading ? "იტვირთება…" : "ფაილის ატვირთვა"}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,image/avif"
              disabled={uploading}
              className="sr-only"
              onChange={(event) => {
                upload(event.currentTarget.files?.[0]);
                event.currentTarget.value = "";
              }}
            />
          </label>
        </div>
        {problem && (
          <Message tone="error" variant="inline" className="mt-2">
            {problem}
          </Message>
        )}
        <div className="mt-3">
          <TextField
            label="ან სურათის ბმული"
            name="image_url"
            value={image}
            onChange={(event) => setImage(event.currentTarget.value)}
            error={errors.image_url}
            placeholder="https://…"
            hint="თეთრ ან გამჭვირვალე ფონზე გადაღებული ფოტო საუკეთესოდ ჯდება; მაქს. 4 მბ"
            maxLength={500}
            autoComplete="off"
            spellCheck={false}
          />
        </div>
      </div>

      <div className="grid grid-cols-2 items-start gap-4">
        <TextField
          label="რიგი"
          name="sort"
          inputMode="numeric"
          defaultValue={fields.sort}
          error={errors.sort}
          hint="პატარა რიცხვი — წინ"
          autoComplete="off"
        />
        <label className="mt-8 flex h-12 cursor-pointer items-center gap-2.5 text-sm font-semibold">
          <input
            type="checkbox"
            name="active"
            defaultChecked={fields.active === "on"}
            className="size-5 accent-brand"
          />
          ჩანს საიტზე
        </label>
      </div>

      <FormError>{state.error}</FormError>
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="submit"
          disabled={pending || uploading}
          className="h-12 cursor-pointer rounded-xl bg-brand px-6 text-[15px] font-semibold text-white transition-colors hover:bg-brand-dark disabled:cursor-not-allowed disabled:opacity-50"
        >
          {pending ? "ინახება…" : slideId === undefined ? "სლაიდის დამატება" : "ცვლილების შენახვა"}
        </button>
        {slideId !== undefined && (
          <Link
            href="/admin/slides"
            prefetch={false}
            className="text-sm font-semibold text-brand hover:underline"
          >
            {state.saved ? "ახალი სლაიდი" : "გაუქმება"}
          </Link>
        )}
        {state.saved && !pending && (
          <Message tone="ok" variant="inline">
            შენახულია
          </Message>
        )}
        {state.created && !pending && (
          <Message tone="ok" variant="inline">
            სლაიდი „{state.created}“ დაემატა
          </Message>
        )}
      </div>
    </form>
  );
}
