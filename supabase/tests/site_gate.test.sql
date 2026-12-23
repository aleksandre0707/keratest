-- Guest functions answer only to the site's own server once the gate is set.
begin;
select plan(13);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000a7', 'admin-gate@example.com');
update public.profiles set is_admin = true where id = '00000000-0000-0000-0000-0000000000a7';
insert into public.app_secrets (key, value) values ('site_gate', 'test-gate-value')
  on conflict (key) do update set value = excluded.value;

-- An order to look for, placed from inside the database.
select set_config('test.number', (public.place_order(
  (select jsonb_build_array(jsonb_build_object('product_id', min(id), 'qty', 1)) from public.products where active),
  '{"name":"Buyer","phone":"555000222","city":"Tbilisi","address":"Street 1"}'::jsonb,
  'საბანკო გადარიცხვა', null)->>'number'), false);

create function pg_temp.order_items() returns jsonb language sql as $$
  select jsonb_build_array(jsonb_build_object('product_id', min(id), 'qty', 1)) from public.products where active
$$;

-- ---------- straight from the internet, with the public key only ----------
set local role anon;
set local request.jwt.claims = '{"role":"anon"}';
set local request.headers = '{"user-agent":"curl"}';
select is(public.from_site(), false, 'a bare API call is not from the site');
select is(public.track_order(current_setting('test.number'), '555000222'), null,
  'an order cannot be looked up, even with the right phone');
select throws_ok(
  $$select public.place_order(pg_temp.order_items(),
      '{"name":"Bot","phone":"555000333","city":"Tbilisi","address":"Street 2"}'::jsonb, 'საბანკო გადარიცხვა', null)$$,
  '42501', null, 'an order cannot be placed');
select throws_ok(
  $$insert into public.requests (kind, customer_name, phone, items) values ('find', 'Bot', '555000333', '[{"custom":"LG 8 kg","qty":1}]')$$,
  '42501', null, 'a request cannot be sent');

-- A wrong value is as good as none.
set local request.headers = '{"x-kera-site":"guess"}';
select is(public.from_site(), false, 'a guessed value is refused');
select is(public.track_order(current_setting('test.number'), '555000222'), null, 'and finds nothing');
select throws_ok($$select value from public.app_secrets$$, '42501', null, 'the value cannot be read');
select throws_ok($$select public.admin_site_gate_status()$$, '42501', null, 'nor its status');

-- ---------- through the site ----------
set local request.headers = '{"x-kera-site":"test-gate-value"}';
select is(public.from_site(), true, 'the site''s own header is accepted');
select is(public.track_order(current_setting('test.number'), '555000222')->>'number', current_setting('test.number'),
  'the order is found');
select lives_ok(
  $$select public.place_order(pg_temp.order_items(),
      '{"name":"Buyer","phone":"555000444","city":"Tbilisi","address":"Street 3"}'::jsonb, 'საბანკო გადარიცხვა', null)$$,
  'an order is placed');
select lives_ok(
  $$insert into public.requests (kind, customer_name, phone, items) values ('find', 'Buyer', '555000444', '[{"custom":"LG 8 kg","qty":1}]')$$,
  'a request is sent');
reset role;

-- ---------- admin ----------
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a7","role":"authenticated","aal":"aal2"}';
select is(public.admin_site_gate_status(), true, 'the admin sees that the check is on');
reset role;

select * from finish();
rollback;
