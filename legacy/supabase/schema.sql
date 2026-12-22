-- ============================================================
-- კერა — მონაცემთა ბაზის სქემა (Supabase / PostgreSQL)
-- გაუშვი Supabase-ის SQL Editor-ში ერთხელ, შემდეგ seed.sql
-- ============================================================

create extension if not exists pgcrypto;

-- ---------- პროფილები ----------
create table if not exists public.profiles (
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

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select is_admin from public.profiles where id = auth.uid()), false);
$$;

-- ახალი მომხმარებლის რეგისტრაციისას პროფილი ავტომატურად იქმნება
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name, phone)
  values (new.id,
          coalesce(new.raw_user_meta_data->>'full_name', ''),
          coalesce(new.raw_user_meta_data->>'phone', ''))
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- პროდუქტები ----------
create table if not exists public.products (
  id          bigserial primary key,
  category    text not null check (category in ('big','bi','home','clim')),
  sub         text not null,
  brand       text not null,
  model       text not null,
  note        text not null default '',
  price       numeric(10,2) not null check (price > 0),
  old_price   numeric(10,2) check (old_price is null or old_price >= 0),
  image_url   text not null default '',
  icon        text not null default 'fridge',
  active      boolean not null default true,
  sort        int not null default 0,
  created_at  timestamptz not null default now()
);

-- თვითღირებულება ცალკე ცხრილშია, რომ მყიდველებმა ვერ ნახონ
create table if not exists public.product_costs (
  product_id  bigint primary key references public.products(id) on delete cascade,
  cost        numeric(10,2) not null check (cost >= 0),
  updated_at  timestamptz not null default now()
);

-- ---------- შეკვეთები ----------
create sequence if not exists public.order_seq start 1001;

create table if not exists public.orders (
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
  updated_at    timestamptz not null default now()
);
create index if not exists orders_user_idx on public.orders(user_id, created_at desc);

create table if not exists public.order_items (
  id          bigserial primary key,
  order_id    bigint not null references public.orders(id) on delete cascade,
  product_id  bigint references public.products(id) on delete set null,
  name        text not null,
  qty         int not null check (qty > 0),
  price       numeric(10,2) not null
);
create index if not exists order_items_order_idx on public.order_items(order_id);

-- გაყიდვის მომენტის თვითღირებულება (მხოლოდ ადმინისთვის)
create table if not exists public.order_item_costs (
  order_item_id bigint primary key references public.order_items(id) on delete cascade,
  cost          numeric(10,2) not null check (cost >= 0)
);

-- ---------- შეთავაზებები (ერთჯერადი ლინკები) ----------
create table if not exists public.offers (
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

-- ---------- მოთხოვნები (საბითუმო ფასი / მოსაძიებელი მოდელი) ----------
create table if not exists public.requests (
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
  created_at    timestamptz not null default now()
);

-- ============================================================
-- უსაფრთხოება (Row Level Security)
-- ============================================================
alter table public.profiles      enable row level security;
alter table public.products      enable row level security;
alter table public.product_costs enable row level security;
alter table public.orders        enable row level security;
alter table public.order_items   enable row level security;
alter table public.order_item_costs enable row level security;
alter table public.offers        enable row level security;
alter table public.requests      enable row level security;

-- profiles: საკუთარი ჩანაწერი; ადმინს — ყველა
drop policy if exists profiles_self_read on public.profiles;
create policy profiles_self_read on public.profiles for select
  using (id = auth.uid() or public.is_admin());
drop policy if exists profiles_self_update on public.profiles;
create policy profiles_self_update on public.profiles for update
  using (id = auth.uid() or public.is_admin()) with check (id = auth.uid() or public.is_admin());
-- is_admin-ს მომხმარებელი თავად ვერ შეცვლის
revoke update on public.profiles from authenticated, anon;
grant update (full_name, phone, city, address, company, tax_id) on public.profiles to authenticated;

-- products: აქტიური პროდუქტები ყველასთვის; რედაქტირება ადმინისთვის
drop policy if exists products_read on public.products;
create policy products_read on public.products for select
  using (active or public.is_admin());
drop policy if exists products_admin on public.products;
create policy products_admin on public.products for all
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists costs_admin on public.product_costs;
create policy costs_admin on public.product_costs for all
  using (public.is_admin()) with check (public.is_admin());

-- orders: მომხმარებელი ხედავს თავისას; შექმნა მხოლოდ place_order / redeem_offer ფუნქციით
drop policy if exists orders_read on public.orders;
create policy orders_read on public.orders for select
  using (user_id = auth.uid() or public.is_admin());
drop policy if exists orders_admin_update on public.orders;
create policy orders_admin_update on public.orders for update
  using (public.is_admin()) with check (public.is_admin());
drop policy if exists orders_admin_delete on public.orders;
create policy orders_admin_delete on public.orders for delete using (public.is_admin());

drop policy if exists items_read on public.order_items;
create policy items_read on public.order_items for select
  using (exists (select 1 from public.orders o where o.id = order_id
                 and (o.user_id = auth.uid() or public.is_admin())));
drop policy if exists items_admin on public.order_items;
create policy items_admin on public.order_items for update
  using (public.is_admin()) with check (public.is_admin());
drop policy if exists item_costs_admin on public.order_item_costs;
create policy item_costs_admin on public.order_item_costs for all
  using (public.is_admin()) with check (public.is_admin());

-- offers: მხოლოდ ადმინი; მყიდველი წვდება get_offer / redeem_offer ფუნქციებით
drop policy if exists offers_admin on public.offers;
create policy offers_admin on public.offers for all
  using (public.is_admin()) with check (public.is_admin());

-- requests: ნებისმიერს შეუძლია გაგზავნა; ნახვა — საკუთარის ან ადმინის
drop policy if exists requests_insert on public.requests;
create policy requests_insert on public.requests for insert
  with check (user_id is null or user_id = auth.uid());
drop policy if exists requests_read on public.requests;
create policy requests_read on public.requests for select
  using (user_id = auth.uid() or public.is_admin());
drop policy if exists requests_admin on public.requests;
create policy requests_admin on public.requests for update
  using (public.is_admin()) with check (public.is_admin());

-- ============================================================
-- ფუნქციები (ფასები სერვერზე ითვლება — მყიდველი ფასს ვერ შეცვლის)
-- ============================================================
create or replace function public.next_numbers(p_transfer boolean, out o_number text, out o_invoice text)
language plpgsql as $$
declare n bigint := nextval('public.order_seq');
begin
  o_number  := 'K-' || n;
  o_invoice := case when p_transfer then 'INV-' || to_char(now() at time zone 'Asia/Tbilisi','YYMMDD') || '-' || n else null end;
end $$;

-- შეკვეთის გაფორმება კალათიდან
-- p_items: [{"product_id": 1, "qty": 2}, ...]
-- p_customer: {"name","phone","email","city","address","company","tax_id","note"}
create or replace function public.place_order(p_items jsonb, p_customer jsonb, p_payment text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_order   public.orders;
  v_total   numeric(12,2) := 0;
  v_num     record;
  it        jsonb;
  p         public.products;
  v_qty     int;
  v_count   int := 0;
  v_item    bigint;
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
    insert into public.order_items (order_id, product_id, name, qty, price)
    values (v_order.id, p.id, p.brand || ' ' || p.model || ' (' || p.sub || ')', v_qty, p.price)
    returning id into v_item;
    insert into public.order_item_costs (order_item_id, cost)
    select v_item, cost from public.product_costs where product_id = p.id;
    v_total := v_total + p.price * v_qty;
    v_count := v_count + 1;
  end loop;

  update public.orders set total = v_total where id = v_order.id;

  -- შესული მომხმარებლის პროფილის შევსება, თუ ცარიელია
  if auth.uid() is not null then
    update public.profiles set
      full_name = case when full_name = '' then trim(p_customer->>'name') else full_name end,
      phone     = case when phone = '' then trim(p_customer->>'phone') else phone end,
      address   = case when address = '' then coalesce(trim(p_customer->>'address'),'') else address end
    where id = auth.uid();
  end if;

  return jsonb_build_object('id', v_order.id, 'number', v_order.number, 'invoice_no', v_order.invoice_no,
                            'total', v_total, 'created_at', v_order.created_at);
end $$;

-- შეთავაზების ნახვა ლინკით (მხოლოდ საჭირო ველები)
create or replace function public.get_offer(p_token uuid)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('id', id, 'customer_name', customer_name, 'name', name, 'type', type, 'icon', icon,
         'note', note, 'price', price, 'old_price', old_price, 'qty', qty, 'expires_at', expires_at,
         'status', case when status = 'active' and expires_at < (now() at time zone 'Asia/Tbilisi')::date
                        then 'expired' else status end)
  from public.offers where token = p_token;
$$;

-- შეთავაზების გამოყენება — ნამდვილად ერთჯერადი (მწკრივი იბლოკება)
create or replace function public.redeem_offer(p_token uuid, p_customer jsonb, p_payment text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  o       public.offers;
  v_order public.orders;
  v_num   record;
  v_item  bigint;
begin
  select * into o from public.offers where token = p_token for update;
  if not found then raise exception 'შეთავაზება ვერ მოიძებნა'; end if;
  if o.status = 'used' then raise exception 'ამ შეთავაზებით შეკვეთა უკვე გაფორმდა'; end if;
  if o.status = 'cancelled' then raise exception 'შეთავაზება გაუქმებულია'; end if;
  if o.expires_at < (now() at time zone 'Asia/Tbilisi')::date then raise exception 'შეთავაზების ვადა გავიდა'; end if;
  if coalesce(trim(p_customer->>'name'),'') = '' then raise exception 'სახელი აუცილებელია'; end if;
  if length(regexp_replace(coalesce(p_customer->>'phone',''), '\D', '', 'g')) < 9 then raise exception 'ტელეფონი არასწორია'; end if;

  select * into v_num from public.next_numbers(p_payment = 'საბანკო გადარიცხვა');

  insert into public.orders (number, user_id, kind, offer_id, status, payment, invoice_no, customer_name, phone,
                             email, city, address, company, tax_id, total)
  values (v_num.o_number, auth.uid(), 'offer', o.id,
          case when p_payment = 'საბანკო გადარიცხვა' then 'awaiting_payment' else 'new' end,
          p_payment, v_num.o_invoice, trim(p_customer->>'name'), trim(p_customer->>'phone'),
          coalesce(trim(p_customer->>'email'),''), coalesce(trim(p_customer->>'city'),''),
          coalesce(trim(p_customer->>'address'),''), coalesce(trim(p_customer->>'company'),''),
          coalesce(trim(p_customer->>'tax_id'),''), o.price * o.qty)
  returning * into v_order;

  insert into public.order_items (order_id, name, qty, price)
  values (v_order.id, o.name || case when o.type <> '' then ' (' || o.type || ')' else '' end, o.qty, o.price)
  returning id into v_item;
  if o.cost is not null then insert into public.order_item_costs values (v_item, o.cost); end if;

  update public.offers set status = 'used', order_id = v_order.id where id = o.id;

  return jsonb_build_object('id', v_order.id, 'number', v_order.number, 'invoice_no', v_order.invoice_no,
                            'total', v_order.total, 'created_at', v_order.created_at);
end $$;

-- შეკვეთის ნახვა ნომრით და ტელეფონით (სტუმრისთვის, ანგარიშის გარეშე)
create or replace function public.track_order(p_number text, p_phone text)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('number', o.number, 'status', o.status, 'payment', o.payment, 'invoice_no', o.invoice_no,
         'total', o.total, 'created_at', o.created_at, 'customer_name', o.customer_name, 'phone', o.phone,
         'city', o.city, 'address', o.address, 'company', o.company, 'tax_id', o.tax_id,
         'items', (select coalesce(jsonb_agg(jsonb_build_object('name', i.name, 'qty', i.qty, 'price', i.price) order by i.id), '[]')
                   from public.order_items i where i.order_id = o.id))
  from public.orders o
  where o.number = upper(trim(p_number))
    and right(regexp_replace(o.phone, '\D', '', 'g'), 9) = right(regexp_replace(p_phone, '\D', '', 'g'), 9);
$$;

grant execute on function public.place_order(jsonb, jsonb, text)  to anon, authenticated;
grant execute on function public.get_offer(uuid)                  to anon, authenticated;
grant execute on function public.redeem_offer(uuid, jsonb, text)  to anon, authenticated;
grant execute on function public.track_order(text, text)          to anon, authenticated;
revoke execute on function public.next_numbers(boolean) from anon, authenticated, public;

-- ============================================================
-- v2: პროდუქტის გვერდი, მარაგი, მიწოდება, პრომო-კოდები, შეფასებები,
--     პარამეტრები, შეტყობინებები (Telegram)
-- ============================================================

-- ---------- პროდუქტის დამატებითი ველები ----------
alter table public.products add column if not exists slug           text not null default '';
alter table public.products add column if not exists description    text not null default '';
alter table public.products add column if not exists specs          jsonb not null default '[]';   -- [["მოცულობა","350 ლ"], ...]
alter table public.products add column if not exists images         jsonb not null default '[]';   -- ["https://...", ...]
alter table public.products add column if not exists warranty       text not null default '';
alter table public.products add column if not exists stock_status   text not null default 'in_stock';
alter table public.products add column if not exists lead_days      int;
alter table public.products add column if not exists supplier_price numeric(10,2);              -- მომწოდებლის (technoshop) ფასი
do $$ begin
  alter table public.products add constraint products_stock_chk check (stock_status in ('in_stock','order','out'));
exception when duplicate_object then null; end $$;

-- ---------- შეკვეთის დამატებითი ველები ----------
alter table public.orders add column if not exists subtotal     numeric(12,2);
alter table public.orders add column if not exists delivery_fee numeric(10,2) not null default 0;
alter table public.orders add column if not exists discount     numeric(10,2) not null default 0;
alter table public.orders add column if not exists promo_code   text;
alter table public.orders add column if not exists seen         boolean not null default false;
alter table public.requests add column if not exists seen       boolean not null default false;

-- ---------- მაღაზიის პარამეტრები (ერთი ჩანაწერი) ----------
create table if not exists public.settings (
  id                 int primary key default 1 check (id = 1),
  free_delivery_from numeric(10,2) not null default 500,
  fee_tbilisi        numeric(10,2) not null default 15,
  fee_regions        numeric(10,2) not null default 30,
  telegram_chat_id   text not null default '',
  updated_at         timestamptz not null default now()
);
insert into public.settings (id) values (1) on conflict do nothing;

-- საიდუმლოები (Telegram ბოტის ტოკენი) — მხოლოდ ბაზის შიგნით, API-დან არავის ჩანს
create table if not exists public.app_secrets (
  key   text primary key,
  value text not null
);
alter table public.app_secrets enable row level security;
revoke all on public.app_secrets from anon, authenticated;

-- ---------- პრომო-კოდები ----------
create table if not exists public.promo_codes (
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

-- ---------- შეფასებები ----------
create table if not exists public.reviews (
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

alter table public.settings    enable row level security;
alter table public.promo_codes enable row level security;
alter table public.reviews     enable row level security;

drop policy if exists settings_read on public.settings;
create policy settings_read on public.settings for select using (true);
drop policy if exists settings_admin on public.settings;
create policy settings_admin on public.settings for update using (public.is_admin()) with check (public.is_admin());

drop policy if exists promo_admin on public.promo_codes;
create policy promo_admin on public.promo_codes for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists reviews_read on public.reviews;
create policy reviews_read on public.reviews for select using (approved or user_id = auth.uid() or public.is_admin());
drop policy if exists reviews_insert on public.reviews;
create policy reviews_insert on public.reviews for insert with check (user_id = auth.uid() and approved = false);
drop policy if exists reviews_admin on public.reviews;
create policy reviews_admin on public.reviews for update using (public.is_admin()) with check (public.is_admin());
drop policy if exists reviews_admin_del on public.reviews;
create policy reviews_admin_del on public.reviews for delete using (public.is_admin() or user_id = auth.uid());

-- ---------- მიწოდების ღირებულება ----------
create or replace function public.delivery_fee(p_subtotal numeric, p_city text)
returns numeric language sql stable security definer set search_path = public as $$
  select case when p_subtotal >= s.free_delivery_from then 0
              when coalesce(p_city,'') ~* '(თბილის|tbilis)' or coalesce(trim(p_city),'') = '' then s.fee_tbilisi
              else s.fee_regions end
  from public.settings s where s.id = 1;
$$;

-- ---------- პრომო-კოდის ფასდაკლება ----------
create or replace function public.promo_discount(p_code text, p_subtotal numeric, p_lock boolean default false)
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

-- კალათაში წინასწარი შემოწმება (მყიდველისთვის)
create or replace function public.check_promo(p_code text, p_subtotal numeric)
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  return jsonb_build_object('ok', true, 'discount', public.promo_discount(p_code, p_subtotal, false));
exception when others then
  return jsonb_build_object('ok', false, 'error', sqlerrm);
end $$;

-- ---------- შეკვეთის გაფორმება (v2: მარაგი, მიწოდება, პრომო) ----------
drop function if exists public.place_order(jsonb, jsonb, text);
create or replace function public.place_order(p_items jsonb, p_customer jsonb, p_payment text, p_promo text default null)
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

-- ---------- შეთავაზების გამოყენება (v2: მიწოდების ღირებულებით) ----------
create or replace function public.redeem_offer(p_token uuid, p_customer jsonb, p_payment text)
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

-- ---------- სტატუსის ნახვა (v2: მიწოდება და ფასდაკლება) ----------
create or replace function public.track_order(p_number text, p_phone text)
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

-- ---------- ფასნამატის გამოყენება (ადმინი) ----------
-- p_percent: % მომწოდებლის ფასზე; p_fixed: + ₾; p_round9: ფასი 9-ით ბოლოვდება (მაგ. 1249)
create or replace function public.apply_markup(p_category text, p_percent numeric, p_fixed numeric, p_round9 boolean)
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

-- ---------- Telegram შეტყობინება ახალ შეკვეთაზე / მოთხოვნაზე ----------
-- საჭიროა Supabase-ში ჩართული pg_net (Database → Extensions → pg_net)
-- და ტოკენი: insert into public.app_secrets values ('telegram_bot_token', '123:ABC');
create or replace function public.notify_telegram(p_text text)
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
  exception when others then null;  -- შეტყობინების შეცდომამ შეკვეთა არ უნდა შეაჩეროს
  end;
end $$;
revoke execute on function public.notify_telegram(text) from anon, authenticated, public;

create or replace function public.on_order_notify() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    return new;  -- ჯამი ჯერ 0-ია; შეტყობინება იგზავნება UPDATE-ზე, როცა total დაითვლება
  end if;
  if old.total = 0 and new.total > 0 then
    perform public.notify_telegram('🛒 ახალი შეკვეთა ' || new.number || E'\n' || new.customer_name || ' · ' || new.phone ||
      E'\n' || new.total || ' ₾ · ' || new.payment || E'\n' || coalesce(nullif(new.city,''),'') || ' ' || coalesce(new.address,''));
  end if;
  return new;
end $$;
drop trigger if exists orders_notify on public.orders;
create trigger orders_notify after insert or update of total on public.orders
  for each row execute function public.on_order_notify();

create or replace function public.on_request_notify() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform public.notify_telegram(case when new.kind = 'find' then '🔎 მოსაძიებელი მოთხოვნა' else '📦 საბითუმო ფასის მოთხოვნა' end ||
    E'\n' || new.customer_name || ' · ' || new.phone || E'\n' ||
    (select string_agg(coalesce(i->>'custom', i->>'name') || ' ×' || (i->>'qty'), E'\n') from jsonb_array_elements(new.items) i));
  return new;
end $$;
drop trigger if exists requests_notify on public.requests;
create trigger requests_notify after insert on public.requests
  for each row execute function public.on_request_notify();

grant execute on function public.place_order(jsonb, jsonb, text, text) to anon, authenticated;
grant execute on function public.check_promo(text, numeric)            to anon, authenticated;
grant execute on function public.delivery_fee(numeric, text)           to anon, authenticated;
grant execute on function public.apply_markup(text, numeric, numeric, boolean) to authenticated;
revoke execute on function public.promo_discount(text, numeric, boolean) from anon, authenticated, public;

-- არსებული პროდუქტებისთვის: მომწოდებლის ფასი = ამჟამინდელი ფასი, slug
update public.products set supplier_price = price where supplier_price is null;
update public.products set slug = lower(regexp_replace(brand || '-' || model, '[^A-Za-z0-9]+', '-', 'g')) where slug = '';
