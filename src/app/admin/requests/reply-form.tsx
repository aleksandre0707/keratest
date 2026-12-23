"use client";

import { useActionState } from "react";
import { MAX_ADMIN_NOTE, REQUEST_STATUS_IDS } from "@/lib/admin-requests";
import { REQUEST_STATUS } from "@/lib/request";
import { saveRequestReply, type ReplyState } from "../actions";

type Props = { requestId: number; status: string; adminNote: string };

export function ReplyForm({ requestId, status, adminNote }: Props) {
  const [state, action, pending] = useActionState<ReplyState, FormData>(saveRequestReply, {});
  const noteId = `reply-${requestId}`;
  const statusId = `status-${requestId}`;

  return (
    <form action={action} className="mt-4 border-t border-line pt-4">
      <input type="hidden" name="id" value={requestId} />
      <label htmlFor={noteId} className="mb-1.5 block text-sm font-semibold">
        პასუხი მყიდველს
      </label>
      <textarea
        id={noteId}
        name="admin_note"
        rows={2}
        maxLength={MAX_ADMIN_NOTE}
        defaultValue={adminNote}
        placeholder="ჩანს მყიდველის ანგარიშში, „ჩემი მოთხოვნები“"
        className="block w-full rounded-xl border border-line bg-white px-3.5 py-2.5 text-[15px] outline-none placeholder:text-faint focus:border-brand"
      />
      <div className="mt-2.5 flex flex-wrap items-center gap-2.5">
        <label htmlFor={statusId} className="sr-only">
          სტატუსი
        </label>
        <select
          id={statusId}
          name="status"
          defaultValue={status}
          className="h-11 min-w-0 flex-1 rounded-xl border border-line bg-white px-3 text-sm font-semibold outline-none focus:border-brand sm:flex-none"
        >
          {REQUEST_STATUS_IDS.map((id) => (
            <option key={id} value={id}>
              {REQUEST_STATUS[id].label}
            </option>
          ))}
        </select>
        <button
          type="submit"
          disabled={pending}
          className="h-11 shrink-0 cursor-pointer rounded-xl bg-brand px-5 text-sm font-semibold text-white transition-colors hover:bg-brand-dark disabled:cursor-not-allowed disabled:opacity-50"
        >
          {pending ? "ინახება…" : "შენახვა"}
        </button>
        {state.saved && !pending && (
          <p role="status" className="text-[13px] font-semibold text-ok">
            შენახულია
          </p>
        )}
        {state.error && (
          <p role="alert" className="text-[13px] text-accent-strong">
            {state.error}
          </p>
        )}
      </div>
    </form>
  );
}
