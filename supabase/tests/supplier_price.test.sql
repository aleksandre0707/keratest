-- The supplier price must be readable and writable by admins only.
-- Run with: npx supabase test db
begin;
create extension if not exists pgtap with schema extensions;
select plan(11);

-- ---------- fixtures (as postgres) ----------
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'alice@example.test'),
  ('00000000-0000-0000-0000-0000000000ad', 'admin@example.test');
update public.profiles set is_admin = true where id = '00000000-0000-0000-0000-0000000000ad';

insert into public.products (id, category, sub, brand, model, price, active) values
  (9101, 'big',  'მაცივარი',     'Test', 'Marked',   100, true),
  (9102, 'big',  'მაცივარი',     'Test', 'NoSupply', 100, true),
  (9103, 'clim', 'კონდიციონერი', 'Test', 'Other',    100, true);
insert into public.product_supplier_prices (product_id, supplier_price) values
  (9101, 1000), (9103, 1000);

select hasnt_column('public', 'products', 'supplier_price', 'products no longer carries the supplier price');
select is(
  (select relrowsecurity from pg_class where oid = 'public.product_supplier_prices'::regclass),
  true,
  'supplier price table has RLS enabled'
);

-- ---------- anonymous visitor ----------
set local role anon;
select throws_ok(
  'select * from public.product_supplier_prices',
  '42501', null,
  'anon cannot read supplier prices'
);
select throws_ok(
  $$select public.apply_markup('big', 10, 0, false)$$,
  '42501', null,
  'anon cannot apply a markup'
);
reset role;

-- ---------- signed-in customer ----------
set local role authenticated;
set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-00000000000a", "role": "authenticated"}';
select is(
  (select count(*)::int from public.product_supplier_prices),
  0,
  'customer cannot read supplier prices'
);
select throws_ok(
  'insert into public.product_supplier_prices (product_id, supplier_price) values (9102, 1)',
  '42501', null,
  'customer cannot write supplier prices'
);
select throws_ok(
  $$select public.apply_markup('big', 10, 0, false)$$,
  'P0001', null,
  'customer cannot apply a markup'
);

-- ---------- admin ----------
set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-0000000000ad", "role": "authenticated","aal":"aal2"}';
select is(
  (select supplier_price from public.product_supplier_prices where product_id = 9101),
  1000.00,
  'admin can read supplier prices'
);
-- 1000 * 1.243 + 5 = 1248 -> rounded up to end in 9.
select lives_ok(
  $$select public.apply_markup('big', 24.3, 5, true)$$,
  'admin can apply a markup'
);
select is(
  (select price from public.products where id = 9101),
  1249.00,
  'markup is computed from the supplier price'
);
select is(
  (select array_agg(price order by id) from public.products where id in (9102, 9103)),
  array[100.00, 100.00]::numeric[],
  'products without a supplier price or in another category keep their price'
);

reset role;
select * from finish();
rollback;
