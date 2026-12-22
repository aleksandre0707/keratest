-- ============================================================
-- Kera (kera.ge) — baseline schema
--
-- Consolidated from legacy/supabase/schema.sql (v1 + v2). Behaviour is
-- unchanged; only the superseded v1 definitions of place_order,
-- redeem_offer and track_order were dropped, and the v2 "add column"
-- statements were folded into the table definitions.
--
-- Prices, delivery fees and discounts are computed server-side only
-- (security definer RPCs). Every table has RLS enabled.
-- ============================================================

create extension if not exists pgcrypto;
-- Used by notify_telegram(); failures there are swallowed on purpose.
create extension if not exists pg_net;

-- ============================================================
-- Tables
-- ============================================================

-- ---------- profiles ----------
create table public.profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  full_name   text not null default '',
  phone       text not null default '',
  city        text not null default 'თბილისი',
  address     text not null default '',
  company     text not null default '',
  tax_id      text not null default '',
  is_admin    boolean not null default false,
  created_at  timestamptz not null default now()
);

-- ---------- products ----------
create table public.products (
  id             bigserial primary key,
  category       text not null check (category in ('big','bi','home','clim')),
  sub            text not null,
  brand          text not null,
  model          text not null,
  note           text not null default '',
  price          numeric(10,2) not null check (price > 0),
  old_price      numeric(10,2) check (old_price is null or old_price >= 0),
  image_url      text not null default '',
  icon           text not null default 'fridge',
  active         boolean not null default true,
  sort           int not null default 0,
  created_at     timestamptz not null default now(),
  slug           text not null default '',
  description    text not null default '',
  specs          jsonb not null default '[]',   -- [["მოცულობა","350 ლ"], ...]
  images         jsonb not null default '[]',   -- ["https://...", ...]
  warranty       text not null default '',
  stock_status   text not null default 'in_stock',
  lead_days      int,
  supplier_price numeric(10,2),                 -- supplier (technoshop) price
  constraint products_stock_chk check (stock_status in ('in_stock','order','out'))
);

-- Cost lives in its own table so customers can never read it.
create table public.product_costs (
  product_id  bigint primary key references public.products(id) on delete cascade,
  cost        numeric(10,2) not null check (cost >= 0),
  updated_at  timestamptz not null default now()
);

-- ---------- orders ----------
create sequence public.order_seq start 1001;

create table public.orders (
  id            bigserial primary key,
  number        text not null unique,
  user_id       uuid references auth.users(id) on delete set null,
  kind          text not null default 'order' check (kind in ('order','offer')),
  offer_id      text,
  status        text not null default 'new'
                check (status in ('new','awaiting_payment','paid','shipped','delivered','cancelled')),
  payment       text not null,
  invoice_no    text,
  customer_name text not null,
  phone         text not null,
  email         text not null default '',
  city          text not null default '',
  address       text not null default '',
  company       text not null default '',
  tax_id        text not null default '',
  note          text not null default '',
  total         numeric(12,2) not null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  subtotal      numeric(12,2),
  delivery_fee  numeric(10,2) not null default 0,
  discount      numeric(10,2) not null default 0,
  promo_code    text,
  seen          boolean not null default false
);
create index orders_user_idx on public.orders(user_id, created_at desc);

create table public.order_items (
  id          bigserial primary key,
  order_id    bigint not null references public.orders(id) on delete cascade,
  product_id  bigint references public.products(id) on delete set null,
  name        text not null,
  qty         int not null check (qty > 0),
  price       numeric(10,2) not null
);
create index order_items_order_idx on public.order_items(order_id);

-- Cost at the moment of sale (admin only).
create table public.order_item_costs (
  order_item_id bigint primary key references public.order_items(id) on delete cascade,
  cost          numeric(10,2) not null check (cost >= 0)
);

-- ---------- offers (single-use links) ----------
create table public.offers (
  id            text primary key,
  token         uuid not null unique default gen_random_uuid(),
  customer_name text not null default '',
  phone         text not null default '',
  name          text not null,
  type          text not null default '',
  icon          text not null default 'fridge',
  note          text not null default '',
  price         numeric(10,2) not null check (price > 0),
  old_price     numeric(10,2),
  cost          numeric(10,2),
  qty           int not null default 1 check (qty > 0),
  expires_at    date not null,
  status        text not null default 'active' check (status in ('active','used','cancelled')),
  order_id      bigint references public.orders(id) on delete set null,
  created_at    timestamptz not null default now()
);

-- ---------- requests (wholesale price / find a model) ----------
create table public.requests (
  id            bigserial primary key,
  user_id       uuid references auth.users(id) on delete set null,
  kind          text not null check (kind in ('wholesale','find')),
  status        text not null default 'new' check (status in ('new','answered','closed')),
  customer_name text not null,
  phone         text not null,
  company       text not null default '',
  tax_id        text not null default '',
  city          text not null default '',
  note          text not null default '',
  items         jsonb not null default '[]',
  admin_note    text not null default '',
  created_at    timestamptz not null default now(),
  seen          boolean not null default false
);

-- ---------- shop settings (single row) ----------
create table public.settings (
  id                 int primary key default 1 check (id = 1),
  free_delivery_from numeric(10,2) not null default 500,
  fee_tbilisi        numeric(10,2) not null default 15,
  fee_regions        numeric(10,2) not null default 30,
  telegram_chat_id   text not null default '',
  updated_at         timestamptz not null default now()
);
insert into public.settings (id) values (1);

-- Secrets (Telegram bot token) — database-internal, never exposed via the API.
create table public.app_secrets (
  key   text primary key,
  value text not null
);

-- ---------- promo codes ----------
create table public.promo_codes (
  code        text primary key,
  percent     numeric(5,2) check (percent is null or (percent > 0 and percent <= 90)),
  amount      numeric(10,2) check (amount is null or amount > 0),
  min_total   numeric(10,2) not null default 0,
  active      boolean not null default true,
  expires_at  date,
  max_uses    int,
  used        int not null default 0,
  created_at  timestamptz not null default now(),
  check (percent is not null or amount is not null)
);

-- ---------- reviews ----------
create table public.reviews (
  id          bigserial primary key,
  product_id  bigint not null references public.products(id) on delete cascade,
  user_id     uuid not null references auth.users(id) on delete cascade,
  author      text not null,
  rating      int not null check (rating between 1 and 5),
  body        text not null default '',
  approved    boolean not null default false,
  created_at  timestamptz not null default now(),
  unique (product_id, user_id)
);

-- ============================================================
-- Auth helpers
-- ============================================================
create function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select is_admin from public.profiles where id = auth.uid()), false);
$$;

-- A profile row is created automatically on sign-up.
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name, phone)
  values (new.id,
          coalesce(new.raw_user_meta_data->>'full_name', ''),
          coalesce(new.raw_user_meta_data->>'phone', ''))
  on conflict (id) do nothing;
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ============================================================
-- Row Level Security
-- ============================================================
alter table public.profiles         enable row level security;
alter table public.products         enable row level security;
alter table public.product_costs    enable row level security;
alter table public.orders           enable row level security;
alter table public.order_items      enable row level security;
alter table public.order_item_costs enable row level security;
alter table public.offers           enable row level security;
alter table public.requests         enable row level security;
alter table public.settings         enable row level security;
alter table public.app_secrets      enable row level security;
alter table public.promo_codes      enable row level security;
alter table public.reviews          enable row level security;

-- profiles: own row; admin sees all
create policy profiles_self_read on public.profiles for select
  using (id = auth.uid() or public.is_admin());
create policy profiles_self_update on public.profiles for update
  using (id = auth.uid() or public.is_admin()) with check (id = auth.uid() or public.is_admin());
-- A user can never change is_admin themselves.
revoke update on public.profiles from authenticated, anon;
grant update (full_name, phone, city, address, company, tax_id) on public.profiles to authenticated;

-- products: active products for everyone; writes for admin
create policy products_read on public.products for select
  using (active or public.is_admin());
create policy products_admin on public.products for all
  using (public.is_admin()) with check (public.is_admin());

create policy costs_admin on public.product_costs for all
  using (public.is_admin()) with check (public.is_admin());

-- orders: users see their own; rows are created only via place_order / redeem_offer
create policy orders_read on public.orders for select
  using (user_id = auth.uid() or public.is_admin());
create policy orders_admin_update on public.orders for update
  using (public.is_admin()) with check (public.is_admin());
create policy orders_admin_delete on public.orders for delete using (public.is_admin());

create policy items_read on public.order_items for select
  using (exists (select 1 from public.orders o where o.id = order_id
                 and (o.user_id = auth.uid() or public.is_admin())));
create policy items_admin on public.order_items for update
  using (public.is_admin()) with check (public.is_admin());
create policy item_costs_admin on public.order_item_costs for all
  using (public.is_admin()) with check (public.is_admin());

-- offers: admin only; customers go through get_offer / redeem_offer
create policy offers_admin on public.offers for all
  using (public.is_admin()) with check (public.is_admin());

-- requests: anyone may submit; read own or admin
create policy requests_insert on public.requests for insert
  with check (user_id is null or user_id = auth.uid());
create policy requests_read on public.requests for select
  using (user_id = auth.uid() or public.is_admin());
create policy requests_admin on public.requests for update
  using (public.is_admin()) with check (public.is_admin());

create policy settings_read on public.settings for select using (true);
create policy settings_admin on public.settings for update
  using (public.is_admin()) with check (public.is_admin());

-- app_secrets: no policies and no grants — unreachable through the API.
revoke all on public.app_secrets from anon, authenticated;

create policy promo_admin on public.promo_codes for all
  using (public.is_admin()) with check (public.is_admin());

create policy reviews_read on public.reviews for select
  using (approved or user_id = auth.uid() or public.is_admin());
create policy reviews_insert on public.reviews for insert
  with check (user_id = auth.uid() and approved = false);
create policy reviews_admin on public.reviews for update
  using (public.is_admin()) with check (public.is_admin());
create policy reviews_admin_del on public.reviews for delete
  using (public.is_admin() or user_id = auth.uid());

-- ============================================================
-- Functions (prices are computed on the server)
-- ============================================================
create function public.next_numbers(p_transfer boolean, out o_number text, out o_invoice text)
language plpgsql as $$
declare n bigint := nextval('public.order_seq');
begin
  o_number  := 'K-' || n;
  o_invoice := case when p_transfer then 'INV-' || to_char(now() at time zone 'Asia/Tbilisi','YYMMDD') || '-' || n else null end;
end $$;

-- ---------- delivery fee ----------
create function public.delivery_fee(p_subtotal numeric, p_city text)
returns numeric language sql stable security definer set search_path = public as $$
  select case when p_subtotal >= s.free_delivery_from then 0
              when coalesce(p_city,'') ~* '(თბილის|tbilis)' or coalesce(trim(p_city),'') = '' then s.fee_tbilisi
              else s.fee_regions end
  from public.settings s where s.id = 1;
$$;

-- ---------- promo code discount ----------
create function public.promo_discount(p_code text, p_subtotal numeric, p_lock boolean default false)
returns numeric language plpgsql security definer set search_path = public as $$
declare pc public.promo_codes;
begin
  if coalesce(trim(p_code),'') = '' then return 0; end if;
  if p_lock then
    select * into pc from public.promo_codes where code = upper(trim(p_code)) for update;
  else
    select * into pc from public.promo_codes where code = upper(trim(p_code));
  end if;
  if not found or not pc.active then raise exception 'პრომო-კოდი არ მოქმედებს'; end if;
  if pc.expires_at is not null and pc.expires_at < (now() at time zone 'Asia/Tbilisi')::date then raise exception 'პრომო-კოდის ვადა გავიდა'; end if;
  if pc.max_uses is not null and pc.used >= pc.max_uses then raise exception 'პრომო-კოდი ამოიწურა'; end if;
  if p_subtotal < pc.min_total then raise exception 'პრომო-კოდი მოქმედებს % ₾-დან', pc.min_total; end if;
  return least(p_subtotal, round(coalesce(p_subtotal * pc.percent / 100, 0) + coalesce(pc.amount, 0), 2));
end $$;

-- Cart-side pre-check for customers.
create function public.check_promo(p_code text, p_subtotal numeric)
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  return jsonb_build_object('ok', true, 'discount', public.promo_discount(p_code, p_subtotal, false));
exception when others then
  return jsonb_build_object('ok', false, 'error', sqlerrm);
end $$;

-- ---------- place an order from the cart ----------
-- p_items:    [{"product_id": 1, "qty": 2}, ...]
-- p_customer: {"name","phone","email","city","address","company","tax_id","note"}
create function public.place_order(p_items jsonb, p_customer jsonb, p_payment text, p_promo text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_order    public.orders;
  v_sub      numeric(12,2) := 0;
  v_disc     numeric(12,2) := 0;
  v_fee      numeric(12,2) := 0;
  v_num      record;
  it         jsonb;
  p          public.products;
  v_qty      int;
  v_item     bigint;
begin
  if coalesce(trim(p_customer->>'name'),'') = '' then raise exception 'სახელი აუცილებელია'; end if;
  if length(regexp_replace(coalesce(p_customer->>'phone',''), '\D', '', 'g')) < 9 then raise exception 'ტელეფონი არასწორია'; end if;
  if p_payment is null or p_payment = '' then raise exception 'აირჩიე გადახდის ფორმა'; end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then raise exception 'კალათა ცარიელია'; end if;

  select * into v_num from public.next_numbers(p_payment = 'საბანკო გადარიცხვა');

  insert into public.orders (number, user_id, kind, status, payment, invoice_no, customer_name, phone, email,
                             city, address, company, tax_id, note, total)
  values (v_num.o_number, auth.uid(), 'order',
          case when p_payment = 'საბანკო გადარიცხვა' then 'awaiting_payment' else 'new' end,
          p_payment, v_num.o_invoice,
          trim(p_customer->>'name'), trim(p_customer->>'phone'), coalesce(trim(p_customer->>'email'),''),
          coalesce(trim(p_customer->>'city'),''), coalesce(trim(p_customer->>'address'),''),
          coalesce(trim(p_customer->>'company'),''), coalesce(trim(p_customer->>'tax_id'),''),
          coalesce(trim(p_customer->>'note'),''), 0)
  returning * into v_order;

  for it in select * from jsonb_array_elements(p_items) loop
    v_qty := greatest(1, least(999, coalesce((it->>'qty')::int, 1)));
    select * into p from public.products where id = (it->>'product_id')::bigint and active;
    if not found then raise exception 'პროდუქტი აღარ არის ხელმისაწვდომი (%)', it->>'product_id'; end if;
    if p.stock_status = 'out' then raise exception '% % ამოიწურა', p.brand, p.model; end if;
    insert into public.order_items (order_id, product_id, name, qty, price)
    values (v_order.id, p.id, p.brand || ' ' || p.model || ' (' || p.sub || ')', v_qty, p.price)
    returning id into v_item;
    insert into public.order_item_costs (order_item_id, cost)
    select v_item, cost from public.product_costs where product_id = p.id;
    v_sub := v_sub + p.price * v_qty;
  end loop;

  if coalesce(trim(p_promo),'') <> '' then
    v_disc := public.promo_discount(p_promo, v_sub, true);
    update public.promo_codes set used = used + 1 where code = upper(trim(p_promo));
  end if;
  v_fee := public.delivery_fee(v_sub - v_disc, p_customer->>'city');

  update public.orders set subtotal = v_sub, discount = v_disc, delivery_fee = v_fee,
         promo_code = nullif(upper(trim(coalesce(p_promo,''))),''), total = v_sub - v_disc + v_fee
  where id = v_order.id;

  -- Fill in the signed-in user's profile where it is still empty.
  if auth.uid() is not null then
    update public.profiles set
      full_name = case when full_name = '' then trim(p_customer->>'name') else full_name end,
      phone     = case when phone = '' then trim(p_customer->>'phone') else phone end,
      address   = case when address = '' then coalesce(trim(p_customer->>'address'),'') else address end
    where id = auth.uid();
  end if;

  return jsonb_build_object('id', v_order.id, 'number', v_order.number, 'invoice_no', v_order.invoice_no,
                            'subtotal', v_sub, 'discount', v_disc, 'delivery_fee', v_fee,
                            'total', v_sub - v_disc + v_fee, 'created_at', v_order.created_at);
end $$;

-- ---------- offers ----------
-- Read an offer by link token (only the fields the customer needs).
create function public.get_offer(p_token uuid)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('id', id, 'customer_name', customer_name, 'name', name, 'type', type, 'icon', icon,
         'note', note, 'price', price, 'old_price', old_price, 'qty', qty, 'expires_at', expires_at,
         'status', case when status = 'active' and expires_at < (now() at time zone 'Asia/Tbilisi')::date
                        then 'expired' else status end)
  from public.offers where token = p_token;
$$;

-- Redeem an offer — truly single-use (the row is locked).
create function public.redeem_offer(p_token uuid, p_customer jsonb, p_payment text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  o       public.offers;
  v_order public.orders;
  v_num   record;
  v_item  bigint;
  v_sub   numeric(12,2);
  v_fee   numeric(12,2);
begin
  select * into o from public.offers where token = p_token for update;
  if not found then raise exception 'შეთავაზება ვერ მოიძებნა'; end if;
  if o.status = 'used' then raise exception 'ამ შეთავაზებით შეკვეთა უკვე გაფორმდა'; end if;
  if o.status = 'cancelled' then raise exception 'შეთავაზება გაუქმებულია'; end if;
  if o.expires_at < (now() at time zone 'Asia/Tbilisi')::date then raise exception 'შეთავაზების ვადა გავიდა'; end if;
  if coalesce(trim(p_customer->>'name'),'') = '' then raise exception 'სახელი აუცილებელია'; end if;
  if length(regexp_replace(coalesce(p_customer->>'phone',''), '\D', '', 'g')) < 9 then raise exception 'ტელეფონი არასწორია'; end if;

  v_sub := o.price * o.qty;
  v_fee := public.delivery_fee(v_sub, p_customer->>'city');
  select * into v_num from public.next_numbers(p_payment = 'საბანკო გადარიცხვა');

  insert into public.orders (number, user_id, kind, offer_id, status, payment, invoice_no, customer_name, phone,
                             email, city, address, company, tax_id, subtotal, delivery_fee, total)
  values (v_num.o_number, auth.uid(), 'offer', o.id,
          case when p_payment = 'საბანკო გადარიცხვა' then 'awaiting_payment' else 'new' end,
          p_payment, v_num.o_invoice, trim(p_customer->>'name'), trim(p_customer->>'phone'),
          coalesce(trim(p_customer->>'email'),''), coalesce(trim(p_customer->>'city'),''),
          coalesce(trim(p_customer->>'address'),''), coalesce(trim(p_customer->>'company'),''),
          coalesce(trim(p_customer->>'tax_id'),''), v_sub, v_fee, v_sub + v_fee)
  returning * into v_order;

  insert into public.order_items (order_id, name, qty, price)
  values (v_order.id, o.name || case when o.type <> '' then ' (' || o.type || ')' else '' end, o.qty, o.price)
  returning id into v_item;
  if o.cost is not null then insert into public.order_item_costs values (v_item, o.cost); end if;

  update public.offers set status = 'used', order_id = v_order.id where id = o.id;

  return jsonb_build_object('id', v_order.id, 'number', v_order.number, 'invoice_no', v_order.invoice_no,
                            'subtotal', v_sub, 'delivery_fee', v_fee, 'total', v_order.total, 'created_at', v_order.created_at);
end $$;

-- ---------- guest order tracking (number + phone) ----------
create function public.track_order(p_number text, p_phone text)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('number', o.number, 'status', o.status, 'payment', o.payment, 'invoice_no', o.invoice_no,
         'subtotal', o.subtotal, 'discount', o.discount, 'delivery_fee', o.delivery_fee, 'promo_code', o.promo_code,
         'total', o.total, 'created_at', o.created_at, 'customer_name', o.customer_name, 'phone', o.phone,
         'city', o.city, 'address', o.address, 'company', o.company, 'tax_id', o.tax_id,
         'items', (select coalesce(jsonb_agg(jsonb_build_object('name', i.name, 'qty', i.qty, 'price', i.price) order by i.id), '[]')
                   from public.order_items i where i.order_id = o.id))
  from public.orders o
  where o.number = upper(trim(p_number))
    and right(regexp_replace(o.phone, '\D', '', 'g'), 9) = right(regexp_replace(p_phone, '\D', '', 'g'), 9);
$$;

-- ---------- markup on supplier price (admin) ----------
-- p_percent: % on supplier price; p_fixed: + GEL; p_round9: price ends in 9 (e.g. 1249)
create function public.apply_markup(p_category text, p_percent numeric, p_fixed numeric, p_round9 boolean)
returns int language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if not public.is_admin() then raise exception 'წვდომა არ გაქვს'; end if;
  update public.products set price = greatest(1,
      case when p_round9 then ceil((supplier_price * (1 + coalesce(p_percent,0)/100) + coalesce(p_fixed,0)) / 10) * 10 - 1
           else round(supplier_price * (1 + coalesce(p_percent,0)/100) + coalesce(p_fixed,0)) end)
  where supplier_price is not null and (p_category is null or p_category = '' or category = p_category);
  get diagnostics n = row_count;
  return n;
end $$;

-- ============================================================
-- Telegram notifications (new order / new request)
-- Token: insert into public.app_secrets values ('telegram_bot_token', '123:ABC');
-- ============================================================
create function public.notify_telegram(p_text text)
returns void language plpgsql security definer set search_path = public as $$
declare tok text; chat text;
begin
  select value into tok from public.app_secrets where key = 'telegram_bot_token';
  select telegram_chat_id into chat from public.settings where id = 1;
  if coalesce(tok,'') = '' or coalesce(chat,'') = '' then return; end if;
  begin
    perform net.http_post(
      url := 'https://api.telegram.org/bot' || tok || '/sendMessage',
      body := jsonb_build_object('chat_id', chat, 'text', p_text),
      headers := '{"Content-Type":"application/json"}'::jsonb);
  exception when others then null;  -- a notification failure must never block an order
  end;
end $$;

create function public.on_order_notify() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    return new;  -- total is still 0; the notification goes out on the UPDATE that sets it
  end if;
  if old.total = 0 and new.total > 0 then
    perform public.notify_telegram('🛒 ახალი შეკვეთა ' || new.number || E'\n' || new.customer_name || ' · ' || new.phone ||
      E'\n' || new.total || ' ₾ · ' || new.payment || E'\n' || coalesce(nullif(new.city,''),'') || ' ' || coalesce(new.address,''));
  end if;
  return new;
end $$;
create trigger orders_notify after insert or update of total on public.orders
  for each row execute function public.on_order_notify();

create function public.on_request_notify() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform public.notify_telegram(case when new.kind = 'find' then '🔎 მოსაძიებელი მოთხოვნა' else '📦 საბითუმო ფასის მოთხოვნა' end ||
    E'\n' || new.customer_name || ' · ' || new.phone || E'\n' ||
    (select string_agg(coalesce(i->>'custom', i->>'name') || ' ×' || (i->>'qty'), E'\n') from jsonb_array_elements(new.items) i));
  return new;
end $$;
create trigger requests_notify after insert on public.requests
  for each row execute function public.on_request_notify();

-- ============================================================
-- Function privileges
-- ============================================================
grant execute on function public.place_order(jsonb, jsonb, text, text) to anon, authenticated;
grant execute on function public.get_offer(uuid)                       to anon, authenticated;
grant execute on function public.redeem_offer(uuid, jsonb, text)       to anon, authenticated;
grant execute on function public.track_order(text, text)               to anon, authenticated;
grant execute on function public.check_promo(text, numeric)            to anon, authenticated;
grant execute on function public.delivery_fee(numeric, text)           to anon, authenticated;
grant execute on function public.apply_markup(text, numeric, numeric, boolean) to authenticated;

revoke execute on function public.next_numbers(boolean)                  from anon, authenticated, public;
revoke execute on function public.promo_discount(text, numeric, boolean) from anon, authenticated, public;
revoke execute on function public.notify_telegram(text)                  from anon, authenticated, public;
