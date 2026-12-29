"use client";

import { useActionState, useSyncExternalStore } from "react";
import { MAX_ADMIN_NOTE, REQUEST_STATUS_IDS } from "@/lib/admin-requests";
import { REQUEST_STATUS } from "@/lib/request";
import { saveRequestReply, type ReplyState } from "../actions";
import { Message } from "@/components/message";

/**
 * Saving refreshes the list, and the refresh can remount this form — which
 * would drop the "saved" confirmation the moment it appears. So the fact that
 * a reply was just saved lives outside the component, for a few seconds.
 */
const SAVED_FOR = 8000;
const justSaved = new Set<number>();
const watchers = new Set<() => void>();
const watch = (notify: () => void) => {
  watchers.add(notify);
  return () => void watchers.delete(notify);
};
function setSaved(id: number, saved: boolean) {
  if (saved) justSaved.add(id);
  else justSaved.delete(id);
  watchers.forEach((notify) => notify());
}

type Props = { requestId: number; status: string; adminNote: string };

export function ReplyForm({ requestId, status, adminNote }: Props) {
  const [state, action, pending] = useActionState<ReplyState, FormData>(async (previous, data) => {
    setSaved(requestId, false);
    const result = await saveRequestReply(previous, data);
    if (result.saved) {
      setSaved(requestId, true);
      window.setTimeout(() => setSaved(requestId, false), SAVED_FOR);
    }
    return result;
  }, {});
  const saved = useSyncExternalStore(
    watch,
    () => justSaved.has(requestId),
    () => false,
  );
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
        {saved && !pending && (
          <Message tone="ok" variant="inline">
            შენახულია
          </Message>
        )}
        {state.error && (
          <Message tone="error" variant="inline">
            {state.error}
          </Message>
        )}
      </div>
    </form>
  );
}
