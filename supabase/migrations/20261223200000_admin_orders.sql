-- Admin panel, orders.
-- 1. orders.updated_at was only maintained by the old client; keep it in the
--    database so it is right no matter who changes a row. Marking an order as
--    seen is bookkeeping, not a change to the order, and does not count.
-- 2. The order list is read newest first.

create function public.touch_order() returns trigger
language plpgsql set search_path = public as $$
begin
  if (to_jsonb(new) - 'seen' - 'updated_at') is distinct from (to_jsonb(old) - 'seen' - 'updated_at') then
    new.updated_at := clock_timestamp();
  end if;
  return new;
end $$;

create trigger orders_touch before update on public.orders
  for each row execute function public.touch_order();

create index orders_created_idx on public.orders (created_at desc);
