import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { MAX_ACTIVE_SLIDES, slideToFields, type AdminSlide } from "@/lib/admin-slides";
import { getAdminSlide, getAdminSlides } from "@/lib/data/admin-slides";
import { requireAdmin } from "@/lib/supabase/admin";
import { ConfirmSubmit } from "../confirm-submit";
import { changeSlide } from "./actions";
import { SlideForm } from "./slide-form";

export const metadata: Metadata = { title: "სლაიდები" };

type Props = PageProps<"/[lang]/admin/slides">;

const SMALL_BUTTON =
  "inline-flex h-10 cursor-pointer items-center rounded-xl border border-line bg-white px-3.5 text-[13px] font-semibold transition-colors hover:border-faint/70";

function SlideRow({ slide, shown }: { slide: AdminSlide; shown: boolean }) {
  return (
    <li
      data-testid="admin-slide"
      data-active={slide.active}
      className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 py-4"
    >
      <div className="flex min-w-0 items-center gap-3">
        <span className="flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-surface text-[11px] text-faint">
          {slide.image_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={slide.image_url}
              alt=""
              loading="lazy"
              referrerPolicy="no-referrer"
              className="size-full object-contain mix-blend-multiply"
            />
          ) : (
            "ფოტო არ არის"
          )}
        </span>
        <div className="min-w-0">
          <p className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
            <span className="font-bold break-words">{slide.title}</span>
            <span
              className={`rounded-full px-2.5 py-0.5 text-[13px] font-semibold ${
                !slide.active
                  ? "bg-surface text-muted"
                  : shown
                    ? "bg-ok-soft text-ok"
                    : "bg-wait-soft text-wait"
              }`}
            >
              {!slide.active ? "დამალულია" : shown ? "ჩანს" : "რიგშია"}
            </span>
          </p>
          <p className="mt-1 text-[13px] break-all text-muted">
            {slide.href} · რიგი {slide.sort}
          </p>
          {(slide.label || slide.note) && (
            <p className="mt-0.5 text-[13px] break-words text-muted">
              {[slide.label, slide.note].filter(Boolean).join(" · ")}
            </p>
          )}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Link href={`/admin/slides?edit=${slide.id}`} prefetch={false} className={SMALL_BUTTON}>
          შეცვლა<span className="sr-only">: {slide.title}</span>
        </Link>
        <form action={changeSlide}>
          <input type="hidden" name="id" value={slide.id} />
          <input type="hidden" name="intent" value={slide.active ? "off" : "on"} />
          <button type="submit" className={SMALL_BUTTON}>
            {slide.active ? "დამალვა" : "ჩვენება"}
          </button>
        </form>
        <form action={changeSlide}>
          <input type="hidden" name="id" value={slide.id} />
          <input type="hidden" name="intent" value="delete" />
          <ConfirmSubmit label="წაშლა" confirmLabel="დიახ, წაიშალოს" />
        </form>
      </div>
    </li>
  );
}

async function SlideEditor({ searchParams }: Pick<Props, "searchParams">) {
  await requireAdmin();
  const raw = (await searchParams).edit;
  const id = typeof raw === "string" && /^\d{1,12}$/.test(raw) ? Number(raw) : 0;
  const slide = id > 0 ? await getAdminSlide(id) : null;
  if (id > 0 && !slide) {
    return (
      <>
        <p className="mb-4 text-sm text-muted">
          ეს სლაიდი აღარ არსებობს — შეგიძლიათ ახალი დაამატოთ.
        </p>
        <SlideForm key="new" />
      </>
    );
  }
  if (!slide) return <SlideForm key="new" />;
  return (
    <>
      <p data-testid="slide-editing" className="mb-4 text-sm font-semibold">
        იცვლება: {slide.title}
      </p>
      <SlideForm key={slide.id} editing={{ id: slide.id, fields: slideToFields(slide) }} />
    </>
  );
}

async function Slides() {
  const slides = await getAdminSlides();
  if (slides.length === 0) {
    return (
      <p className="mt-3 rounded-2xl border border-dashed border-line bg-surface px-6 py-12 text-center text-muted">
        საკუთარი სლაიდი ჯერ არ არის — მთავარ გვერდზე ჩანს სამი ყველაზე დიდი ფასდაკლება.
      </p>
    );
  }
  // The home page takes the first few active slides in this same order.
  const shown = new Set(
    slides
      .filter((slide) => slide.active)
      .slice(0, MAX_ACTIVE_SLIDES)
      .map((slide) => slide.id),
  );
  return (
    <>
      {shown.size === 0 && (
        <p className="mb-2 text-[13px] text-muted">
          ყველა სლაიდი დამალულია — მთავარ გვერდზე ჩანს სამი ყველაზე დიდი ფასდაკლება.
        </p>
      )}
      <ul className="divide-y divide-line">
        {slides.map((slide) => (
          <SlideRow key={slide.id} slide={slide} shown={shown.has(slide.id)} />
        ))}
      </ul>
    </>
  );
}

export default function AdminSlidesPage({ searchParams }: Props) {
  return (
    <>
      <h1 className="mb-5 text-2xl font-extrabold tracking-tight sm:text-3xl">სლაიდები</h1>
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)] lg:gap-8">
        <section aria-labelledby="new-slide" className="rounded-2xl border border-line p-4 sm:p-6">
          <h2 id="new-slide" className="mb-1 text-lg font-extrabold tracking-tight">
            სლაიდი
          </h2>
          <p className="mb-4 text-[13px] leading-relaxed text-muted">
            მთავარი გვერდის სლაიდერი. როცა ერთი მაინც ჩანს, ავტომატური ფასდაკლებების ნაცვლად თქვენი
            სლაიდები გამოჩნდება (პირველი {MAX_ACTIVE_SLIDES}).
          </p>
          <Suspense
            fallback={
              <div aria-hidden="true" className="animate-shimmer h-96 rounded-xl bg-surface" />
            }
          >
            <SlideEditor searchParams={searchParams} />
          </Suspense>
        </section>
        <section
          aria-labelledby="slide-list"
          className="min-w-0 rounded-2xl border border-line p-4 sm:p-6"
        >
          <h2 id="slide-list" className="mb-1 text-lg font-extrabold tracking-tight">
            სლაიდები
          </h2>
          <Suspense
            fallback={
              <div aria-hidden="true" className="animate-shimmer mt-3 h-40 rounded-xl bg-surface" />
            }
          >
            <Slides />
          </Suspense>
        </section>
      </div>
    </>
  );
}
