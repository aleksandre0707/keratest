"use client";

import { useRef, useState } from "react";
import { IMPORT_TEMPLATE, MAX_IMPORT_BYTES } from "@/lib/admin-import";
import { previewImport, runImport, type ImportPreview, type ImportResult } from "./actions";

const LINK =
  "inline-flex h-11 items-center rounded-xl border border-line bg-white px-4 text-sm font-semibold transition-colors hover:border-faint/70";

export function ImportForm() {
  const picker = useRef<HTMLInputElement>(null);
  const [fileName, setFileName] = useState("");
  const [text, setText] = useState("");
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [busy, setBusy] = useState("");
  const [problem, setProblem] = useState("");

  async function choose(file: File | undefined) {
    setPreview(null);
    setResult(null);
    setProblem("");
    setText("");
    if (!file) return;
    setFileName(file.name);
    if (file.size > MAX_IMPORT_BYTES) return setProblem("ფაილი ძალიან დიდია (მაქს. 1 მბ).");

    setBusy("ფაილი მოწმდება…");
    try {
      const content = await file.text();
      const checked = await previewImport(content);
      if (checked.error) setProblem(checked.error);
      else {
        setText(content);
        setPreview(checked);
      }
    } catch {
      setProblem("ფაილი ვერ წავიკითხეთ. სცადეთ თავიდან.");
    }
    setBusy("");
  }

  async function run() {
    setBusy("იმპორტი მიმდინარეობს…");
    setProblem("");
    try {
      const done = await runImport(text);
      if ("error" in done) setProblem(done.error);
      else {
        setResult(done);
        setPreview(null);
        setText("");
        setFileName("");
        if (picker.current) picker.current.value = "";
      }
    } catch {
      setProblem("იმპორტი ვერ შესრულდა. სცადეთ თავიდან.");
    }
    setBusy("");
  }

  const usable = preview ? preview.add + preview.update : 0;

  return (
    <div className="space-y-4">
      <p className="text-[13px] leading-relaxed text-muted">
        Excel-ში: „შენახვა როგორც“ → CSV UTF-8. პროდუქტი იძებნება ბრენდით და მოდელით: არსებული
        განახლდება, ახალი დაემატება. ცარიელი უჯრა არსებულ მნიშვნელობას არ ცვლის.
      </p>
      <div className="flex flex-wrap gap-2.5">
        <a
          href={`data:text/csv;charset=utf-8,${encodeURIComponent(IMPORT_TEMPLATE)}`}
          download="kera-products-template.csv"
          className={LINK}
        >
          შაბლონის ჩამოტვირთვა
        </a>
        <a href="/admin/pricing/export" download className={LINK}>
          მთელი კატალოგის ჩამოტვირთვა
        </a>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        {/* The native control is in English and cannot be styled; the label acts as the button. */}
        <label
          className={`inline-flex h-11 items-center rounded-xl bg-brand px-5 text-sm font-semibold text-white transition-colors focus-within:ring-2 focus-within:ring-brand focus-within:ring-offset-2 ${
            busy ? "cursor-not-allowed opacity-50" : "cursor-pointer hover:bg-brand-dark"
          }`}
        >
          CSV ფაილის არჩევა
          <input
            ref={picker}
            type="file"
            accept=".csv,text/csv,text/plain"
            disabled={!!busy}
            aria-label="CSV ფაილი"
            onChange={(event) => choose(event.target.files?.[0])}
            className="sr-only"
          />
        </label>
        {fileName && <p className="min-w-0 text-sm break-all text-muted">{fileName}</p>}
      </div>

      <p aria-live="polite" className="text-sm font-semibold text-brand empty:hidden">
        {busy}
      </p>
      {problem && (
        <p
          role="alert"
          className="rounded-xl bg-accent-soft px-3.5 py-3 text-sm text-accent-strong"
        >
          {problem}
        </p>
      )}

      {preview && (
        <div data-testid="import-preview" className="space-y-3">
          <p className="rounded-xl bg-brand-soft px-3.5 py-3 text-sm text-brand">
            განახლდება: <b>{preview.update}</b> · დაემატება: <b>{preview.add}</b>
            {preview.issueCount > 0 && (
              <>
                {" "}
                · გამოტოვდება: <b>{preview.issueCount}</b>
              </>
            )}
          </p>
          {preview.issueCount > 0 && (
            <div className="rounded-xl border border-line">
              <p className="border-b border-line bg-surface px-3.5 py-2 text-[13px] font-semibold">
                ხაზები, რომლებიც არ შეიტანება
                {preview.issueCount > preview.issues.length &&
                  ` (ნაჩვენებია პირველი ${preview.issues.length})`}
              </p>
              <ul className="max-h-64 divide-y divide-line overflow-auto text-[13px]">
                {preview.issues.map((issue) => (
                  <li key={issue.line} data-testid="import-issue" className="px-3.5 py-2">
                    <span className="font-semibold tabular-nums">ხაზი {issue.line}</span>
                    <span className="text-muted"> · {issue.label} · </span>
                    <span className="text-accent-strong">{issue.message}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {usable > 0 ? (
            <button
              type="button"
              onClick={run}
              disabled={!!busy}
              className="h-12 cursor-pointer rounded-xl bg-brand px-6 text-[15px] font-semibold text-white transition-colors hover:bg-brand-dark disabled:cursor-not-allowed disabled:opacity-50"
            >
              იმპორტი ({usable})
            </button>
          ) : (
            <p className="text-sm text-muted">ფაილში გამოსადეგი ხაზი არ არის.</p>
          )}
        </div>
      )}

      {result && !("error" in result) && (
        <p
          role="status"
          className="rounded-xl bg-ok-soft px-3.5 py-3 text-sm font-semibold text-ok"
        >
          იმპორტი დასრულდა: განახლდა {result.updated}, დაემატა {result.added}
          {result.skipped > 0 && `, გამოტოვდა ${result.skipped}`}.
        </p>
      )}
    </div>
  );
}
