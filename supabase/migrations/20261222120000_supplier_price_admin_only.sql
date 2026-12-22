-- The supplier (technoshop) price was a column of public.products. RLS is
-- row-level only, so every visitor who could read an active product could
-- also read what the shop pays for it. Move it to an admin-only table, the
-- same way product_costs keeps the cost away from customers.

create table public.product_supplier_prices (
  product_id     bigint primary key references public.products(id) on delete cascade,
  supplier_price numeric(10,2) not null check (supplier_price >= 0),
  updated_at     timestamptz not null default now()
);

alter table public.product_supplier_prices enable row level security;

create policy supplier_prices_admin on public.product_supplier_prices for all
  using (public.is_admin()) with check (public.is_admin());

-- Visitors have no business with this table at all.
revoke all on public.product_supplier_prices from anon;

insert into public.product_supplier_prices (product_id, supplier_price)
select id, supplier_price from public.products where supplier_price is not null;

alter table public.products drop column supplier_price;

-- Same formula as before, reading the supplier price from its new home.
-- p_percent: % on supplier price; p_fixed: + GEL; p_round9: price ends in 9 (e.g. 1249)
create or replace function public.apply_markup(p_category text, p_percent numeric, p_fixed numeric, p_round9 boolean)
returns int language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if not public.is_admin() then raise exception 'წვდომა არ გაქვს'; end if;
  update public.products p set price = greatest(1,
      case when p_round9 then ceil((s.supplier_price * (1 + coalesce(p_percent,0)/100) + coalesce(p_fixed,0)) / 10) * 10 - 1
           else round(s.supplier_price * (1 + coalesce(p_percent,0)/100) + coalesce(p_fixed,0)) end)
  from public.product_supplier_prices s
  where s.product_id = p.id
    and (p_category is null or p_category = '' or p.category = p_category);
  get diagnostics n = row_count;
  return n;
end $$;
