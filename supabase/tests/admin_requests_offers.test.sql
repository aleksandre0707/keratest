-- Requests are answered and offers are made by admins only.
begin;
select plan(10);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000b1', 'admin-ro@example.com'),
  ('00000000-0000-0000-0000-0000000000b2', 'buyer-ro@example.com');
update public.profiles set is_admin = true where id = '00000000-0000-0000-0000-0000000000b1';

insert into public.requests (id, user_id, kind, customer_name, phone, items) values
  (990001, '00000000-0000-0000-0000-0000000000b2', 'find', 'მყიდველი', '555000001', '[{"custom":"Bosch WAN28","qty":1}]');
insert into public.offers (id, name, price, cost, expires_at) values
  ('T-OFFER-1', 'Bosch WAN28', 1500, 1100, current_date + 7);

-- ---------- the customer who sent the request ----------
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000b2","role":"authenticated"}';

select is((select count(*) from public.requests where id = 990001), 1::bigint, 'customer sees their own request');
update public.requests set status = 'answered', admin_note = 'forged', seen = true where id = 990001;
select is((select count(*) from public.offers), 0::bigint, 'customer cannot list offers (cost and tokens stay private)');
select throws_ok(
  $$insert into public.offers (id, name, price, expires_at) values ('T-FORGED', 'TV', 1, current_date + 7)$$,
  '42501', null, 'customer cannot create an offer');
update public.offers set price = 1, status = 'cancelled';

reset role;
select is((select status || '/' || admin_note || '/' || seen from public.requests where id = 990001),
  'new//false', 'customer cannot answer or mark their own request');
select is((select price::text || '/' || status from public.offers where id = 'T-OFFER-1'),
  '1500.00/active', 'customer cannot change an offer');

-- ---------- guest ----------
set local role anon;
set local request.jwt.claims = '{"role":"anon"}';
select is((select count(*) from public.requests), 0::bigint, 'guest sees no requests');
select is((select count(*) from public.offers), 0::bigint, 'guest cannot list offers');
reset role;

-- ---------- admin ----------
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000b1","role":"authenticated","aal":"aal2"}';

update public.requests set status = 'answered', admin_note = 'გამოგიგზავნეთ შეთავაზება', seen = true where id = 990001;
select is((select status || '/' || seen from public.requests where id = 990001), 'answered/true', 'admin answers a request');

insert into public.offers (id, name, price, expires_at) values ('T-OFFER-2', 'LG F2', 1200, current_date + 3);
select is((select count(*) from public.offers where id like 'T-OFFER-%'), 2::bigint, 'admin creates and lists offers');

update public.offers set status = 'cancelled' where id = 'T-OFFER-1';
select is(
  (select public.get_offer((select token from public.offers where id = 'T-OFFER-1'))->>'status'),
  'cancelled', 'a cancelled offer shows as cancelled to its holder');

select * from finish();
rollback;
