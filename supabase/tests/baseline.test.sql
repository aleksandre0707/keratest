-- Security and pricing guarantees of the baseline schema.
-- Run with: npx supabase test db
begin;
create extension if not exists pgtap with schema extensions;
select plan(24);

-- These tests call the guest functions as a bare API role. The site gate is
-- tested on its own (site_gate.test.sql), so it is switched off here.
delete from public.app_secrets where key = 'site_gate';

-- ---------- fixtures (as postgres) ----------
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'alice@example.test'),
  ('00000000-0000-0000-0000-00000000000b', 'bob@example.test'),
  ('00000000-0000-0000-0000-0000000000ad', 'admin@example.test');
update public.profiles set is_admin = true where id = '00000000-0000-0000-0000-0000000000ad';

insert into public.products (id, category, sub, brand, model, price, active, stock_status) values
  (9001, 'big', 'მაცივარი', 'Test', 'Cheap',  100, true,  'in_stock'),
  (9002, 'big', 'მაცივარი', 'Test', 'Pricey', 600, true,  'in_stock'),
  (9003, 'big', 'მაცივარი', 'Test', 'Hidden', 300, false, 'in_stock'),
  (9004, 'big', 'მაცივარი', 'Test', 'Gone',   200, true,  'out');
insert into public.product_costs (product_id, cost) values (9001, 70);
insert into public.promo_codes (code, percent, max_uses) values ('TEN', 10, 1);
insert into public.offers (id, token, name, price, qty, expires_at) values
  ('OF-1', '11111111-1111-1111-1111-111111111111', 'Custom fridge', 450, 1, current_date + 7);
insert into public.app_secrets (key, value) values ('telegram_bot_token', '');

-- ---------- RLS is on everywhere ----------
select is(
  (select count(*)::int from pg_tables where schemaname = 'public' and not rowsecurity),
  0,
  'every public table has RLS enabled'
);

-- ---------- anonymous visitor ----------
set local role anon;

select is(
  (select count(*)::int from public.products where id between 9001 and 9004),
  3,
  'anon sees only active products'
);
select is((select count(*)::int from public.product_costs), 0, 'anon cannot read product costs');
select throws_ok(
  'select * from public.app_secrets',
  '42501', null,
  'anon cannot read app_secrets'
);
select is((select count(*)::int from public.offers), 0, 'anon cannot list offers');
select throws_ok(
  $$insert into public.orders (number, payment, customer_name, phone, total)
    values ('K-FAKE', 'x', 'x', '555000000', 1)$$,
  '42501', null,
  'anon cannot insert orders directly'
);
select throws_ok(
  $$select public.next_numbers(true)$$,
  '42501', null,
  'anon cannot call next_numbers'
);
select throws_ok(
  $$select public.promo_discount('TEN', 100, false)$$,
  '42501', null,
  'anon cannot call promo_discount directly'
);
select throws_ok(
  $$select public.apply_markup(null, 10, 0, true)$$,
  '42501', null,
  'anon cannot apply markup'
);

-- Server-side pricing: the client sends ids and quantities only.
select set_config('test.order1', public.place_order(
    '[{"product_id": 9001, "qty": 2, "price": 1}]'::jsonb,
    '{"name": "Guest", "phone": "555 11 22 33", "city": "თბილისი"}'::jsonb,
    'საბანკო გადარიცხვა'
  )::text, true);
select is(
  current_setting('test.order1')::jsonb - 'id' - 'number' - 'invoice_no' - 'created_at',
  '{"subtotal": 200, "discount": 0, "delivery_fee": 15, "total": 215}'::jsonb,
  'place_order ignores client price and adds the Tbilisi delivery fee'
);
select is(
  public.place_order(
    '[{"product_id": 9001, "qty": 1}]'::jsonb,
    '{"name": "Guest", "phone": "555112233", "city": "ბათუმი"}'::jsonb,
    'განვადება'
  ) ->> 'delivery_fee',
  '30.00',
  'regional delivery fee applies outside Tbilisi'
);
select is(
  public.place_order(
    '[{"product_id": 9002, "qty": 1}]'::jsonb,
    '{"name": "Guest", "phone": "555112233", "city": "ბათუმი"}'::jsonb,
    'განვადება',
    'ten'
  ) - 'id' - 'number' - 'invoice_no' - 'created_at',
  '{"subtotal": 600, "discount": 60, "delivery_fee": 0, "total": 540}'::jsonb,
  'promo discount applies and delivery is free from 500'
);
select throws_ok(
  $$select public.place_order('[{"product_id": 9002, "qty": 1}]'::jsonb,
      '{"name": "Guest", "phone": "555112233"}'::jsonb, 'განვადება', 'TEN')$$,
  'პრომო-კოდი ამოიწურა',
  'promo code respects max_uses'
);
select throws_ok(
  $$select public.place_order('[{"product_id": 9003, "qty": 1}]'::jsonb,
      '{"name": "Guest", "phone": "555112233"}'::jsonb, 'განვადება')$$,
  'P0001', null,
  'inactive products cannot be ordered'
);
select throws_ok(
  $$select public.place_order('[{"product_id": 9004, "qty": 1}]'::jsonb,
      '{"name": "Guest", "phone": "555112233"}'::jsonb, 'განვადება')$$,
  'P0001', null,
  'out-of-stock products cannot be ordered'
);
select is((select count(*)::int from public.orders), 0, 'anon cannot read orders, even their own');
select is(
  (select jsonb_array_length(public.track_order(
     current_setting('test.order1')::jsonb ->> 'number', '+995 555 11 22 33') -> 'items')),
  1,
  'guest can track an order by number and phone'
);

-- Offers are single-use.
select is(
  public.redeem_offer('11111111-1111-1111-1111-111111111111',
    '{"name": "Guest", "phone": "555112233", "city": "თბილისი"}'::jsonb, 'განვადება') ->> 'total',
  '465.00',
  'redeem_offer charges offer price plus delivery'
);
select throws_ok(
  $$select public.redeem_offer('11111111-1111-1111-1111-111111111111',
      '{"name": "Guest", "phone": "555112233"}'::jsonb, 'განვადება')$$,
  'ამ შეთავაზებით შეკვეთა უკვე გაფორმდა',
  'an offer cannot be redeemed twice'
);

-- ---------- signed-in customers ----------
reset role;
set local role authenticated;
set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-00000000000a", "role": "authenticated"}';

select lives_ok(
  $$select public.place_order('[{"product_id": 9001, "qty": 1}]'::jsonb,
      '{"name": "Alice", "phone": "555000001"}'::jsonb, 'განვადება')$$,
  'a signed-in customer can place an order'
);
select is((select count(*)::int from public.orders), 1, 'alice sees only her own order');
select throws_ok(
  $$update public.profiles set is_admin = true where id = auth.uid()$$,
  '42501', null,
  'a customer cannot make themselves admin'
);

set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-00000000000b", "role": "authenticated"}';
select is((select count(*)::int from public.orders), 0, 'bob cannot see alice''s order');
select throws_ok(
  $$select public.apply_markup(null, 10, 0, true)$$,
  'წვდომა არ გაქვს',
  'a non-admin cannot apply markup'
);

reset role;
select * from finish();
rollback;
