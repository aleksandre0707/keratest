-- Stage 4.1: the API roles hold no more than they use, and customer input is bounded.
begin;
select plan(16);

-- These tests call the guest functions as a bare API role. The site gate is
-- tested on its own (site_gate.test.sql), so it is switched off here.
delete from public.app_secrets where key = 'site_gate';

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000000e1', 'admin-hard@example.com', '{}'),
  ('00000000-0000-0000-0000-0000000000e2', 'buyer-hard@example.com',
   jsonb_build_object('full_name', repeat('ა', 500), 'phone', repeat('5', 200)));
update public.profiles set is_admin = true where id = '00000000-0000-0000-0000-0000000000e1';

-- ---------- privileges ----------
-- A new table gets Supabase's default grants; this fails until they are cut down.
select is(
  (select string_agg(distinct table_name, ', ') from information_schema.role_table_grants
   where table_schema = 'public' and grantee in ('anon', 'authenticated')
     and privilege_type in ('TRUNCATE', 'TRIGGER', 'REFERENCES')),
  null, 'no API role may truncate, add triggers to or reference a table');
select is(
  (select string_agg(distinct table_name, ', ') from information_schema.role_table_grants
   where table_schema = 'public' and grantee = 'anon'
     and privilege_type in ('INSERT', 'UPDATE', 'DELETE')),
  null, 'guests hold no table-wide write privilege');
select is(
  (select string_agg(p.proname, ', ' order by p.proname) from pg_proc p
   where p.pronamespace = 'public'::regnamespace and p.prorettype = 'trigger'::regtype
     and (has_function_privilege('anon', p.oid, 'execute')
          or has_function_privilege('authenticated', p.oid, 'execute'))),
  null, 'trigger functions cannot be called through the API');
select is(
  (select string_agg(p.proname, ', ' order by p.proname) from pg_proc p
   where p.pronamespace = 'public'::regnamespace and p.prosecdef
     and not exists (select 1 from unnest(coalesce(p.proconfig, '{}')) c where c like 'search_path=%')),
  null, 'every security definer function pins its search path');
select is(
  (select string_agg(c.relname, ', ' order by c.relname) from pg_class c
   where c.relnamespace = 'public'::regnamespace and c.relkind = 'r' and not c.relrowsecurity),
  null, 'every table has row level security');

-- ---------- sign-up metadata is cut, not trusted ----------
select is((select char_length(full_name) || '/' || char_length(phone) from public.profiles
           where id = '00000000-0000-0000-0000-0000000000e2'), '100/30',
  'an oversized name or phone at sign-up is cut to size');

-- ---------- a guest calling the order function directly ----------
set local role anon;
set local request.jwt.claims = '{"role":"anon"}';

select throws_ok(
  $$select public.place_order(
      (select jsonb_agg(jsonb_build_object('product_id', 1, 'qty', 1)) from generate_series(1, 51)),
      '{"name":"ტესტი","phone":"555000111"}', 'საბანკო გადარიცხვა')$$,
  'კალათაში ძალიან ბევრი პოზიციაა', 'a cart of more than 50 lines is refused');
select throws_ok(
  format($$select public.place_order('[{"product_id":%s,"qty":1}]',
      jsonb_build_object('name', repeat('ა', 101), 'phone', '555000111'), 'საბანკო გადარიცხვა')$$,
    (select min(id) from public.products where active and stock_status <> 'out')),
  '23514', null, 'an oversized name is refused');
select throws_ok(
  format($$select public.place_order('[{"product_id":%s,"qty":1}]',
      jsonb_build_object('name', 'ტესტი', 'phone', '555000111', 'note', repeat('x', 1001)), 'საბანკო გადარიცხვა')$$,
    (select min(id) from public.products where active and stock_status <> 'out')),
  '23514', null, 'an oversized note is refused');
select throws_ok(
  format($$select public.place_order('[{"product_id":%s,"qty":1}]',
      '{"name":"ტესტი","phone":"555000111"}', repeat('x', 81))$$,
    (select min(id) from public.products where active and stock_status <> 'out')),
  '23514', null, 'an oversized payment label is refused');
select lives_ok(
  format($$select public.place_order('[{"product_id":%s,"qty":1}]',
      '{"name":"ტესტი","phone":"555000111","note":"ზარი 18:00-ის შემდეგ"}', 'საბანკო გადარიცხვა')$$,
    (select min(id) from public.products where active and stock_status <> 'out')),
  'an ordinary order still goes through');
select throws_ok('delete from public.orders', '42501', null, 'guest cannot delete orders');
reset role;

-- ---------- a customer ----------
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000e2","role":"authenticated"}';
select throws_ok(
  $$update public.profiles set address = repeat('x', 301) where id = '00000000-0000-0000-0000-0000000000e2'$$,
  '23514', null, 'an oversized profile field is refused');
select throws_ok(
  format($$insert into public.reviews (product_id, user_id, author, rating, body)
           values (%s, '00000000-0000-0000-0000-0000000000e2', 'მყიდველი', 5, repeat('x', 2001))$$,
    (select min(id) from public.products)),
  '23514', null, 'an oversized review is refused');
reset role;

-- ---------- admin ----------
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000e1","role":"authenticated","aal":"aal2"}';
select throws_ok('delete from public.orders', '42501', null, 'even an admin cannot delete orders');
select throws_ok('update public.order_item_costs set cost = 0', '42501', null,
  'the cost recorded at the time of sale cannot be rewritten');
reset role;

select * from finish();
rollback;
