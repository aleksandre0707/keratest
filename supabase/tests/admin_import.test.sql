-- CSV import: admin only, all or nothing.
begin;
select plan(11);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000e1', 'admin-imp@example.com'),
  ('00000000-0000-0000-0000-0000000000e2', 'buyer-imp@example.com');
update public.profiles set is_admin = true where id = '00000000-0000-0000-0000-0000000000e1';

insert into public.products (id, category, sub, brand, model, note, price, warranty) values
  (9401, 'big', 'მაცივარი', 'ImpTest', 'Old One', 'ძველი აღწერა', 800, '1 წელი');
insert into public.product_costs (product_id, cost) values (9401, 600);

-- ---------- guest and customer ----------
set local role anon;
set local request.jwt.claims = '{"role":"anon"}';
select throws_ok(
  $$select public.admin_import_products('[{"brand":"X","model":"Y","category":"big","sub":"z","price":1}]')$$,
  '42501', null, 'guest cannot import');
reset role;

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000e2","role":"authenticated"}';
select throws_ok(
  $$select public.admin_import_products('[{"brand":"X","model":"Y","category":"big","sub":"z","price":1}]')$$,
  '42501', null, 'customer cannot import');
reset role;

-- ---------- admin ----------
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000e1","role":"authenticated","aal":"aal2"}';

select is(
  public.admin_import_products('[
    {"brand":"imptest","model":"OLD  ONE","price":849,"supplier_price":700},
    {"brand":"ImpTest","model":"New Two","category":"bi","sub":"ღუმელი","price":1200,"cost":900,
     "specs":[["მოცულობა","65 ლ"]],"slug":"imptest-new-two"}
  ]'::jsonb),
  '{"added": 1, "updated": 1}'::jsonb, 'one product updated, one added');

select is((select price::text || '/' || note || '/' || warranty from public.products where id = 9401),
  '849.00/ძველი აღწერა/1 წელი', 'only the given columns change on an existing product');
select is((select cost from public.product_costs where product_id = 9401), 600.00,
  'a cost that was not given is left alone');
select is((select supplier_price from public.product_supplier_prices where product_id = 9401), 700.00,
  'supplier price goes to its admin-only table');
select is(
  (select p.category || '/' || p.price || '/' || p.slug || '/' || p.specs::text || '/' || c.cost
   from public.products p join public.product_costs c on c.product_id = p.id
   where p.brand = 'ImpTest' and p.model = 'New Two'),
  'bi/1200.00/imptest-new-two/[["მოცულობა", "65 ლ"]]/900.00', 'the new product is stored with its cost');
select is((select count(*) from public.products where brand ilike 'imptest'), 2::bigint,
  'matching ignores letter case and spaces, so no duplicate is made');

-- One bad row undoes the whole file.
select throws_ok(
  $$select public.admin_import_products('[
      {"brand":"ImpTest","model":"Old One","price":1},
      {"brand":"ImpTest","model":"Broken","category":"toys","sub":"x","price":5}
    ]'::jsonb)$$,
  '23514', null, 'a row the catalogue refuses fails the import');
select is((select price from public.products where id = 9401), 849.00,
  'and nothing from that file is kept');

select throws_ok(
  $$select public.admin_import_products('{"brand":"x"}'::jsonb)$$,
  null, null, 'input must be a list of rows');

select * from finish();
rollback;
