-- CSV import from the admin panel: add or update many products in one
-- transaction, so a bad row can never leave the catalogue half-imported.
--
-- Rows arrive already validated by the application. A product is matched by
-- brand + model (ignoring letter case and spaces). Keys that are absent from
-- a row leave the stored value alone. Cost and supplier price go to their
-- own admin-only tables.
--
-- security invoker: the function has no rights of its own, so row level
-- security still decides; the explicit check only gives a clear error.

create function public.admin_import_products(p_rows jsonb)
returns jsonb language plpgsql security invoker set search_path = public as $$
declare
  r         jsonb;
  v_id      bigint;
  v_added   int := 0;
  v_updated int := 0;
begin
  if not public.is_admin() then
    raise exception 'წვდომა არ გაქვს' using errcode = '42501';
  end if;
  if jsonb_typeof(p_rows) is distinct from 'array' or jsonb_array_length(p_rows) > 1000 then
    raise exception 'მაქსიმუმ 1000 პროდუქტი ერთ იმპორტში';
  end if;

  for r in select * from jsonb_array_elements(p_rows) loop
    if coalesce(trim(r->>'brand'), '') = '' or coalesce(trim(r->>'model'), '') = '' then
      raise exception 'ბრენდი ან მოდელი აკლია';
    end if;

    select id into v_id from public.products
    where lower(regexp_replace(brand || '|' || model, '\s+', '', 'g'))
        = lower(regexp_replace((r->>'brand') || '|' || (r->>'model'), '\s+', '', 'g'))
    order by id limit 1;

    if v_id is null then
      insert into public.products
        (category, sub, brand, model, note, price, old_price, stock_status, lead_days,
         warranty, image_url, description, specs, slug)
      values
        (r->>'category', r->>'sub', trim(r->>'brand'), trim(r->>'model'), coalesce(r->>'note', ''),
         (r->>'price')::numeric, (r->>'old_price')::numeric, coalesce(r->>'stock_status', 'in_stock'),
         (r->>'lead_days')::int, coalesce(r->>'warranty', ''), coalesce(r->>'image_url', ''),
         coalesce(r->>'description', ''), coalesce(r->'specs', '[]'::jsonb), coalesce(r->>'slug', ''))
      returning id into v_id;
      v_added := v_added + 1;
    else
      update public.products set
        category     = coalesce(r->>'category', category),
        sub          = coalesce(r->>'sub', sub),
        note         = coalesce(r->>'note', note),
        price        = coalesce((r->>'price')::numeric, price),
        old_price    = coalesce((r->>'old_price')::numeric, old_price),
        stock_status = coalesce(r->>'stock_status', stock_status),
        lead_days    = coalesce((r->>'lead_days')::int, lead_days),
        warranty     = coalesce(r->>'warranty', warranty),
        image_url    = coalesce(r->>'image_url', image_url),
        description  = coalesce(r->>'description', description),
        specs        = coalesce(r->'specs', specs)
      where id = v_id;
      v_updated := v_updated + 1;
    end if;

    if r ? 'cost' then
      insert into public.product_costs (product_id, cost) values (v_id, (r->>'cost')::numeric)
      on conflict (product_id) do update set cost = excluded.cost, updated_at = now();
    end if;
    if r ? 'supplier_price' then
      insert into public.product_supplier_prices (product_id, supplier_price)
      values (v_id, (r->>'supplier_price')::numeric)
      on conflict (product_id) do update set supplier_price = excluded.supplier_price, updated_at = now();
    end if;
  end loop;

  return jsonb_build_object('added', v_added, 'updated', v_updated);
end $$;

revoke execute on function public.admin_import_products(jsonb) from public, anon;
grant execute on function public.admin_import_products(jsonb) to authenticated;
