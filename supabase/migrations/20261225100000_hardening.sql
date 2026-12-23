-- Stage 4.1: hardening after a review of every table, policy, grant and function.
-- Nothing here changes what the shop or the admin panel can do.

-- ---------- orders are never deleted, only cancelled ----------
drop policy orders_admin_delete on public.orders;

-- ---------- table privileges ----------
-- Supabase grants everything on new tables to the API roles and leaves the
-- rest to row level security. TRUNCATE is not covered by row level security,
-- and guests write to one table only, so the grants are cut down to what is used.
revoke truncate, trigger, references on all tables in schema public from anon, authenticated;
revoke insert, update, delete on all tables in schema public from anon;
grant insert (kind, customer_name, phone, company, tax_id, city, note, items, user_id)
  on public.requests to anon;

-- Orders and their lines are written only by place_order and redeem_offer.
revoke insert, delete on public.orders, public.order_items from authenticated;
-- The cost at the time of sale is history: read by admins, written by nobody.
revoke insert, update, delete on public.order_item_costs from authenticated;
revoke insert, delete on public.settings, public.profiles from authenticated;

-- ---------- functions ----------
-- Trigger functions are not meant to be called; the markup is for signed-in admins.
revoke execute on function public.handle_new_user()   from public, anon, authenticated;
revoke execute on function public.on_order_notify()   from public, anon, authenticated;
revoke execute on function public.on_request_notify() from public, anon, authenticated;
revoke execute on function public.touch_order()       from public, anon, authenticated;
revoke execute on function public.apply_markup(text, numeric, numeric, boolean) from public, anon;
alter function public.next_numbers(boolean) set search_path = public;

-- ---------- sizes of what customers type ----------
-- The site trims these fields, but the functions can be called directly with
-- the public key, so the database keeps its own limits (a little above the site's).
-- NOT VALID: applies to new and changed rows, without judging old ones.
alter table public.orders add constraint orders_text_lengths check (
  char_length(customer_name) between 1 and 100
  and char_length(phone) <= 30
  and char_length(email) <= 254
  and char_length(city) <= 60
  and char_length(address) <= 300
  and char_length(company) <= 120
  and char_length(tax_id) <= 30
  and char_length(note) <= 1000
  and char_length(payment) between 1 and 80
) not valid;

alter table public.profiles add constraint profiles_text_lengths check (
  char_length(full_name) <= 100
  and char_length(phone) <= 30
  and char_length(city) <= 60
  and char_length(address) <= 300
  and char_length(company) <= 120
  and char_length(tax_id) <= 30
) not valid;

alter table public.reviews add constraint reviews_text_lengths check (
  char_length(author) between 1 and 100
  and char_length(body) <= 2000
) not valid;

-- Sign-up carries the name and phone as free-form metadata; an oversized value
-- is cut rather than refused, so it can never block creating the account.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name, phone)
  values (new.id,
          left(coalesce(new.raw_user_meta_data->>'full_name', ''), 100),
          left(coalesce(new.raw_user_meta_data->>'phone', ''), 30))
  on conflict (id) do nothing;
  return new;
end $$;
revoke execute on function public.handle_new_user() from public, anon, authenticated;

-- ---------- place_order: a bounded cart ----------
-- Unchanged except for one line: at most 50 lines, the same limit as the site's cart.
CREATE OR REPLACE FUNCTION public.place_order(p_items jsonb, p_customer jsonb, p_payment text, p_promo text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
  if jsonb_array_length(p_items) > 50 then raise exception 'კალათაში ძალიან ბევრი პოზიციაა'; end if;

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
end $function$;
