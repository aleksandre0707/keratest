"use client";

import { useActionState, useState } from "react";
import { ORDER_STATUS_IDS } from "@/lib/admin-orders";
import { ORDER_STATUS } from "@/lib/checkout";
import { setOrderStatus, type StatusState } from "../../actions";

export function StatusForm({ orderId, status }: { orderId: number; status: string }) {
  const [state, action, pending] = useActionState<StatusState, FormData>(setOrderStatus, {});
  const current = state.saved ?? status;
  const [choice, setChoice] = useState(current);

  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="id" value={orderId} />
      <label htmlFor="order-status" className="block text-sm font-semibold">
        სტატუსი
      </label>
      <div className="flex gap-2.5">
        <select
          id="order-status"
          name="status"
          value={choice}
          onChange={(event) => setChoice(event.target.value)}
          className="h-12 min-w-0 flex-1 rounded-xl border border-line bg-white px-3 text-[15px] font-semibold outline-none focus:border-brand"
        >
          {ORDER_STATUS_IDS.map((id) => (
            <option key={id} value={id}>
              {ORDER_STATUS[id].label}
            </option>
          ))}
        </select>
        <button
          type="submit"
          disabled={pending || choice === current}
          className="h-12 shrink-0 cursor-pointer rounded-xl bg-brand px-5 text-[15px] font-semibold text-white transition-colors hover:bg-brand-dark disabled:cursor-not-allowed disabled:opacity-50"
        >
          {pending ? "ინახება…" : "შენახვა"}
        </button>
      </div>
      {state.error && (
        <p role="alert" className="text-[13px] text-accent-strong">
          {state.error}
        </p>
      )}
      {state.saved && choice === current && (
        <p role="status" className="text-[13px] font-semibold text-ok">
          სტატუსი შეიცვალა: {ORDER_STATUS[state.saved]?.label ?? state.saved}
        </p>
      )}
    </form>
  );
}
