-- Admin rights exist only in a session confirmed with a second factor.
begin;
select plan(12);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000f1', 'admin-2fa@example.com'),
  ('00000000-0000-0000-0000-0000000000f2', 'buyer-2fa@example.com');
update public.profiles set is_admin = true where id = '00000000-0000-0000-0000-0000000000f1';
select set_config('test.order', (public.place_order(
  (select jsonb_build_array(jsonb_build_object('product_id', min(id), 'qty', 1)) from public.products where active),
  '{"name":"Buyer","phone":"555000111","city":"Tbilisi","address":"Street 1"}'::jsonb,
  'საბანკო გადარიცხვა', null)->>'id'), false);
insert into public.product_costs (product_id, cost)
  select min(id), 1 from public.products on conflict (product_id) do nothing;

-- ---------- admin, password only ----------
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000f1","role":"authenticated","aal":"aal1"}';
select is(public.is_admin(), false, 'password alone is not an admin session');
select is((select count(*) from public.orders), 0::bigint, 'sees no orders');
select is((select count(*) from public.product_costs), 0::bigint, 'sees no costs');
select is((select count(*) from public.promo_codes), 0::bigint, 'sees no promo codes');
select throws_ok($$select public.apply_markup(null, 10, 0, false)$$, null, null, 'cannot change prices');
select throws_ok(
  $$insert into public.products (category, sub, brand, model, price, slug) values ('home', 'x', 'Zz2fa', 'M1', 10, 'zz2fa-m1')$$,
  '42501', null, 'cannot add a product');
select throws_ok(
  $$insert into storage.objects (bucket_id, name) values ('product-images', 'products/2fa.webp')$$,
  '42501', null, 'cannot upload a photo');
update public.orders set status = 'paid' where id = current_setting('test.order')::bigint;
reset role;
select is((select status from public.orders where id = current_setting('test.order')::bigint),
  'awaiting_payment', 'cannot change an order');

-- A claim without the level (older token) counts as password only.
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000f1","role":"authenticated"}';
select is(public.is_admin(), false, 'a session without an assurance level is not an admin session');
reset role;

-- ---------- admin, second factor given ----------
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000f1","role":"authenticated","aal":"aal2"}';
select is(public.is_admin(), true, 'with the second factor the admin is an admin');
select is((select count(*) from public.orders where id = current_setting('test.order')::bigint), 1::bigint, 'and sees orders');
reset role;

-- ---------- a customer gains nothing from a second factor ----------
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000f2","role":"authenticated","aal":"aal2"}';
select is(public.is_admin(), false, 'a customer with a second factor is still a customer');
reset role;

select * from finish();
rollback;
