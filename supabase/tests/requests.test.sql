begin;
select plan(9);

-- These tests call the guest functions as a bare API role. The site gate is
-- tested on its own (site_gate.test.sql), so it is switched off here.
delete from public.app_secrets where key = 'site_gate';

-- A customer account to test "own requests only".
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000c1', 'req-one@example.com'),
  ('00000000-0000-0000-0000-0000000000c2', 'req-two@example.com');

-- ---------- guest ----------
set local role anon;

select lives_ok(
  $$insert into public.requests (kind, customer_name, phone, items)
    values ('find', 'სტუმარი', '555000001', '[{"custom":"LG სარეცხი 8 კგ","qty":1}]')$$,
  'guest can submit a request');

select throws_ok(
  $$insert into public.requests (kind, customer_name, phone, items, status)
    values ('find', 'სტუმარი', '555000001', '[{"custom":"x","qty":1}]', 'answered')$$,
  '42501', null, 'guest cannot set the status');

select throws_ok(
  $$insert into public.requests (kind, customer_name, phone, items, admin_note)
    values ('find', 'სტუმარი', '555000001', '[{"custom":"x","qty":1}]', 'forged answer')$$,
  '42501', null, 'guest cannot write the shop''s answer');

select throws_ok(
  $$insert into public.requests (user_id, kind, customer_name, phone, items)
    values ('00000000-0000-0000-0000-0000000000c1', 'find', 'სტუმარი', '555000001', '[{"custom":"x","qty":1}]')$$,
  '42501', null, 'guest cannot file a request under someone''s account');

select throws_ok(
  $$insert into public.requests (kind, customer_name, phone, items)
    values ('find', 'სტუმარი', '555000001', '[]')$$,
  '23514', null, 'a request needs at least one item');

select throws_ok(
  $$insert into public.requests (kind, customer_name, phone, items)
    values ('find', repeat('x', 101), '555000001', '[{"custom":"x","qty":1}]')$$,
  '23514', null, 'over-long text is refused');

select is((select count(*) from public.requests), 0::bigint, 'guest cannot read requests');

-- ---------- signed-in customer ----------
reset role;
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000c1","role":"authenticated"}';

insert into public.requests (user_id, kind, customer_name, phone, items)
values ('00000000-0000-0000-0000-0000000000c1', 'wholesale', 'მყიდველი', '555000002',
        '[{"product_id":1,"name":"x","qty":10,"price":100}]');

select is((select count(*) from public.requests), 1::bigint, 'customer sees only their own request');

-- Row level security leaves the customer no row to update.
update public.requests set admin_note = 'forged';
select is((select admin_note from public.requests), '', 'customer cannot edit a request');

select * from finish();
rollback;
