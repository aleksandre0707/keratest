"use client";

import { useActionState } from "react";
import { ConfirmSubmit } from "../confirm-submit";
import { removeUnusedImages, type CleanupState } from "./actions";
import { Message } from "@/components/message";

/** `count` is null when the storage could not be read. */
export function ImageCleanup({ count, size }: { count: number | null; size: string }) {
  const [state, action, pending] = useActionState<CleanupState>(removeUnusedImages, {});

  return (
    <form action={action} className="flex flex-wrap items-center gap-3">
      <p data-testid="unused-images" className="text-sm font-semibold">
        {count === null
          ? "სია ვერ წავიკითხეთ."
          : count === 0
            ? "გამოუყენებელი ფოტო არ არის."
            : `${count} ფოტო · ${size}`}
      </p>
      {!!count && !pending && (
        <ConfirmSubmit label="წაშლა" confirmLabel={`დიახ, წაიშალოს ${count} ფოტო`} />
      )}
      {pending && <p className="text-sm text-muted">იშლება…</p>}
      {state.removed !== undefined && !pending && (
        <Message tone="ok" variant="inline">
          წაიშალა {state.removed} ფოტო
        </Message>
      )}
      {state.error && !pending && (
        <Message tone="error" variant="inline">
          {state.error}
        </Message>
      )}
    </form>
  );
}
