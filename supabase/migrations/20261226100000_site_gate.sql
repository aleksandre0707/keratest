-- Stage 4.2: guest requests are accepted only when they come through the site.
--
-- The functions a guest uses (placing an order, looking one up, sending a
-- request) can also be called straight from the internet with the public API
-- key, which would walk around the captcha on the site's forms. The site's
-- server therefore sends a header that only it knows, and the database checks
-- it. The value lives in app_secrets (key `site_gate`), which nobody can read
-- through the API; while it is not set, the check is off.

create function public.from_site() returns boolean
language plpgsql stable security definer set search_path = public as $$
declare
  v_secret text;
  v_claims text := current_setting('request.jwt.claims', true);
begin
  select value into v_secret from public.app_secrets where key = 'site_gate';
  if coalesce(v_secret, '') = '' then return true; end if;
  -- No API request at all: a migration, the SQL editor, a test.
  if coalesce(v_claims, '') = '' then return true; end if;
  if (v_claims::jsonb ->> 'role') = 'service_role' then return true; end if;
  return coalesce(nullif(current_setting('request.headers', true), '')::jsonb ->> 'x-kera-site', '')
         = v_secret;
end $$;

-- Looking an order up by number and phone: nothing is found from elsewhere,
-- so numbers and phones cannot be tried out in bulk.
create or replace function public.track_order(p_number text, p_phone text)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('number', o.number, 'status', o.status, 'payment', o.payment, 'invoice_no', o.invoice_no,
         'subtotal', o.subtotal, 'discount', o.discount, 'delivery_fee', o.delivery_fee, 'promo_code', o.promo_code,
         'total', o.total, 'created_at', o.created_at, 'customer_name', o.customer_name, 'phone', o.phone,
         'city', o.city, 'address', o.address, 'company', o.company, 'tax_id', o.tax_id,
         'items', (select coalesce(jsonb_agg(jsonb_build_object('name', i.name, 'qty', i.qty, 'price', i.price) order by i.id), '[]')
                   from public.order_items i where i.order_id = o.id))
  from public.orders o
  where public.from_site()
    and o.number = upper(trim(p_number))
    and right(regexp_replace(o.phone, '\D', '', 'g'), 9) = right(regexp_replace(p_phone, '\D', '', 'g'), 9);
$$;

-- Placing an order. An offer link is not covered: it needs its own secret token.
create function public.orders_from_site() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.kind = 'order' and not public.from_site() then
    raise exception 'orders are accepted through the site only' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger orders_from_site before insert on public.orders
  for each row execute function public.orders_from_site();
revoke execute on function public.orders_from_site() from public, anon, authenticated;

-- Sending a price / sourcing request.
create policy requests_from_site on public.requests as restrictive
  for insert to anon, authenticated with check (public.from_site());

-- For the admin settings page: only whether the check is on, never the value.
create function public.admin_site_gate_status() returns boolean
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then
    raise exception 'admins only' using errcode = '42501';
  end if;
  return exists (select 1 from public.app_secrets where key = 'site_gate' and value <> '');
end $$;
revoke execute on function public.admin_site_gate_status() from public, anon;
grant  execute on function public.admin_site_gate_status() to authenticated;
