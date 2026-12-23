-- The catalogue is edited by admins only.
begin;
select plan(9);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000c1', 'admin-p@example.com'),
  ('00000000-0000-0000-0000-0000000000c2', 'buyer-p@example.com');
update public.profiles set is_admin = true where id = '00000000-0000-0000-0000-0000000000c1';

insert into public.products (id, category, sub, brand, model, price, active) values
  (9301, 'big', 'მაცივარი', 'Test', 'Shown', 500, true),
  (9302, 'big', 'მაცივარი', 'Test', 'Hidden', 500, false);
insert into public.product_costs (product_id, cost) values (9301, 350);

-- ---------- customer ----------
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000c2","role":"authenticated"}';

select is((select count(*) from public.products where id in (9301, 9302)), 1::bigint,
  'customer sees only products on sale');
select throws_ok(
  $$insert into public.products (category, sub, brand, model, price) values ('big', 'x', 'Forged', 'One', 1)$$,
  '42501', null, 'customer cannot add a product');
update public.products set price = 1, active = true where id in (9301, 9302);
delete from public.products where id = 9301;
select throws_ok(
  $$insert into public.product_costs (product_id, cost) values (9302, 1)$$,
  '42501', null, 'customer cannot write a cost');

reset role;
select is((select price::text || '/' || active from public.products where id = 9301), '500.00/true',
  'customer cannot change or delete a product');
select is((select active from public.products where id = 9302), false, 'customer cannot unhide a product');

-- ---------- admin ----------
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000c1","role":"authenticated","aal":"aal2"}';

select is((select count(*) from public.products where id in (9301, 9302)), 2::bigint,
  'admin sees hidden products too');
update public.products set price = 549, active = true where id = 9302;
select is((select price::text || '/' || active from public.products where id = 9302), '549.00/true',
  'admin edits a product');
insert into public.product_costs (product_id, cost) values (9302, 400)
  on conflict (product_id) do update set cost = excluded.cost;
select is((select cost from public.product_costs where product_id = 9302), 400.00, 'admin sets a cost');
insert into public.products (id, category, sub, brand, model, price) values (9303, 'bi', 'ღუმელი', 'Test', 'New', 900);
select is((select count(*) from public.products where id = 9303), 1::bigint, 'admin adds a product');

select * from finish();
rollback;
