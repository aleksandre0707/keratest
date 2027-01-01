-- Prices follow their source only through the keyed function, and a jump is held.
begin;
select plan(20);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000f1', 'admin-sync@example.com'),
  ('00000000-0000-0000-0000-0000000000f2', 'buyer-sync@example.com');
update public.profiles set is_admin = true where id = '00000000-0000-0000-0000-0000000000f1';
delete from public.app_secrets where key in ('price_sync', 'telegram_bot_token');

insert into public.products (id, category, sub, brand, model, price, old_price, stock_status) overriding system value values
  (900001, 'big', 'მაცივარი', 'Sync', 'A1', 1000, null, 'in_stock'),
  (900002, 'big', 'მაცივარი', 'Sync', 'B2', 1000, null, 'in_stock'),
  (900003, 'big', 'მაცივარი', 'Sync', 'C3', 1000, null, 'in_stock'),
  (900004, 'big', 'მაცივარი', 'Sync', 'D4', 1000, null, 'out'),
  (900005, 'big', 'მაცივარი', 'Sync', 'E5', 1000, null, 'in_stock');
insert into public.product_sources (product_id, url) values
  (900001, 'https://ee.ge/macivari/sync-a1-p1'),
  (900002, 'https://www.megatechnica.ge/ka/product/2/sync-b2'),
  (900003, 'https://ee.ge/macivari/sync-c3-p3'),
  (900004, 'https://ee.ge/macivari/sync-d4-p4');

select throws_ok(
  $$insert into public.product_sources (product_id, url) values (900005, 'https://example.com/x')$$,
  '23514', null, 'a source must be one of the two shops');

-- ---------- without a secret nobody gets in ----------
set local role anon;
set local request.jwt.claims = '{"role":"anon"}';
select throws_ok($$select * from public.price_sync_sources('')$$, '42501', null,
  'with no secret set the source list is closed');
select throws_ok($$select public.price_sync_apply('', '[]'::jsonb)$$, '42501', null,
  'with no secret set nothing can be applied');
select throws_ok($$select * from public.product_sources$$, '42501', null,
  'a guest cannot read where prices come from');
reset role;

insert into public.app_secrets (key, value) values ('price_sync', 'test-price-sync-secret-0123456789');

set local role anon;
set local request.jwt.claims = '{"role":"anon"}';
select throws_ok($$select public.price_sync_apply('wrong-key', '[]'::jsonb)$$, '42501', null,
  'a wrong key is refused');
select is((select count(*)::int from public.price_sync_sources('test-price-sync-secret-0123456789')
           where product_id between 900001 and 900004), 4,
  'the runner gets the pages to read');

-- ---------- one run ----------
select is(
  public.price_sync_apply('test-price-sync-secret-0123456789', '[
    {"id": 900001, "ok": true, "price": 899.99, "old_price": 1199.99, "in_stock": true},
    {"id": 900002, "ok": true, "price": 300, "in_stock": true},
    {"id": 900003, "ok": false, "error": "HTTP 503"},
    {"id": 900004, "ok": true, "price": 1000, "in_stock": true},
    {"id": 900005, "ok": true, "price": 1, "in_stock": true}
  ]'::jsonb) - 'run',
  '{"checked": 4, "changed": 2, "held": 1, "failed": 1}'::jsonb,
  'a run reports what it did and skips products without a source');
reset role;

select is((select price || '/' || old_price from public.products where id = 900001), '899.99/1199.99',
  'an ordinary change is applied with the crossed-out price');
select is((select price from public.products where id = 900002), 1000::numeric,
  'a jump beyond 40% is held');
select is((select pending_price from public.product_sources where product_id = 900002), 300::numeric,
  'the held price is remembered');
select is((select price || '/' || (select fails from public.product_sources where product_id = 900003)
           from public.products where id = 900003), '1000.00/1',
  'an unreadable page changes nothing and is counted');
select is((select stock_status from public.products where id = 900004), 'in_stock',
  'a product the source sells again is back in stock');
select is((select price from public.products where id = 900005), 1000::numeric,
  'a product without a source is never touched');

-- ---------- the next run confirms the jump; a product leaves the source ----------
set local role anon;
set local request.jwt.claims = '{"role":"anon"}';
select is(
  public.price_sync_apply('test-price-sync-secret-0123456789', '[
    {"id": 900002, "ok": true, "price": 300, "in_stock": true},
    {"id": 900001, "ok": true, "in_stock": false},
    {"id": 900003, "ok": true, "price": 0.5, "in_stock": true}
  ]'::jsonb) - 'run',
  '{"checked": 3, "changed": 2, "held": 0, "failed": 1}'::jsonb,
  'the second run applies the confirmed price');
reset role;
select is((select price from public.products where id = 900002), 300::numeric,
  'the same price read twice is applied');
select is((select stock_status || '/' || price from public.products where id = 900001), 'out/899.99',
  'a product the source dropped is out of stock, its price kept');
select is((select fails from public.product_sources where product_id = 900003), 2,
  'a nonsense price counts as unreadable');

-- ---------- who sees the journal ----------
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000f2","role":"authenticated","aal":"aal1"}';
select is((select count(*)::int from public.price_sync_log), 0, 'a buyer sees no journal');
select throws_ok($$select public.admin_price_sync_status()$$, '42501', null, 'a buyer gets no status');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000f1","role":"authenticated","aal":"aal2"}';
select ok((public.admin_price_sync_status()->>'key')::boolean
          and (select count(*) from public.price_sync_log) >= 6,
  'the admin sees the status and the journal');

select * from finish();
rollback;
