begin;
select plan(11);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000a1', 'admin-orders@example.com'),
  ('00000000-0000-0000-0000-0000000000a2', 'buyer-orders@example.com');
update public.profiles set is_admin = true where id = '00000000-0000-0000-0000-0000000000a1';

-- A guest order to work with.
select set_config('test.order', public.place_order(
  (select jsonb_build_array(jsonb_build_object('product_id', min(id), 'qty', 1)) from public.products where active),
  '{"name":"ტესტ მყიდველი","phone":"555123456","city":"თბილისი","address":"რუსთაველის 1"}'::jsonb,
  'საბანკო გადარიცხვა', null)::text, false);

create temp table before_change as
  select id, updated_at from public.orders where id = (current_setting('test.order')::jsonb->>'id')::bigint;
grant select on before_change to authenticated, anon;

-- ---------- a signed-in customer ----------
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a2","role":"authenticated"}';

select is((select count(*) from public.orders), 0::bigint, 'customer does not see a stranger''s order');
update public.orders set status = 'paid';
update public.orders set seen = true;
select throws_ok('delete from public.orders', '42501', null, 'customer cannot delete orders');

reset role;
select is((select status from public.orders o join before_change b using (id)), 'awaiting_payment',
  'customer cannot change an order''s status');
select is((select seen from public.orders o join before_change b using (id)), false,
  'customer cannot mark an order as seen');
select is((select count(*) from public.orders o join before_change b using (id)), 1::bigint,
  'customer cannot delete an order');

-- ---------- guest ----------
set local role anon;
select throws_ok($$update public.orders set status = 'cancelled'$$,'42501', null, 'guest holds no write privilege on orders');
reset role;
select is((select status from public.orders o join before_change b using (id)), 'awaiting_payment',
  'guest cannot change an order''s status');

-- ---------- admin ----------
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated","aal":"aal2"}';

select is((select count(*) from public.orders o join before_change b using (id)), 1::bigint, 'admin sees the order');

update public.orders set seen = true where id = (select id from before_change);
select is(
  (select o.updated_at = b.updated_at from public.orders o join before_change b using (id)),
  true, 'marking an order as seen does not count as a change');

update public.orders set status = 'paid' where id = (select id from before_change);
select is((select status from public.orders o join before_change b using (id)), 'paid', 'admin changes the status');
select is(
  (select o.updated_at > b.updated_at from public.orders o join before_change b using (id)),
  true, 'a status change moves updated_at');

select * from finish();
rollback;
