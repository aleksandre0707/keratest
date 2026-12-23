-- Promo codes are managed and reviews are moderated by admins only.
begin;
select plan(17);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000c1', 'admin-pr@example.com'),
  ('00000000-0000-0000-0000-0000000000c2', 'buyer-pr@example.com'),
  ('00000000-0000-0000-0000-0000000000c3', 'other-pr@example.com');
update public.profiles set is_admin = true where id = '00000000-0000-0000-0000-0000000000c1';

insert into public.promo_codes (code, percent) values ('T-SECRET10', 10);
insert into public.reviews (id, product_id, user_id, author, rating, body) values
  (990001, (select min(id) from public.products), '00000000-0000-0000-0000-0000000000c2', 'მყიდველი', 5, 'კარგია'),
  (990002, (select min(id) from public.products), '00000000-0000-0000-0000-0000000000c3', 'სხვა', 1, 'ცუდია');

-- ---------- a customer ----------
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000c2","role":"authenticated"}';

select is((select count(*) from public.promo_codes), 0::bigint, 'customer cannot list promo codes');
select throws_ok(
  $$insert into public.promo_codes (code, percent) values ('T-FORGED', 90)$$,
  '42501', null, 'customer cannot create a promo code');
update public.promo_codes set percent = 90, active = false;
delete from public.promo_codes;
select is((public.check_promo('t-secret10', 1000)->>'discount')::numeric, 100::numeric,
  'customer can still use a code they were given');

select is((select count(*) from public.reviews where id in (990001, 990002)), 1::bigint,
  'customer sees their own pending review, not another customer''s');
update public.reviews set approved = true, rating = 1 where id in (990001, 990002);
select throws_ok(
  $$insert into public.reviews (product_id, user_id, author, rating, approved)
    values ((select max(id) from public.products), '00000000-0000-0000-0000-0000000000c2', 'მყიდველი', 5, true)$$,
  '42501', null, 'customer cannot publish a review on their own');
delete from public.reviews where id = 990002;

reset role;
select is((select percent::text || '/' || active from public.promo_codes where code = 'T-SECRET10'),
  '10.00/true', 'customer cannot change or delete a promo code');
select is((select approved::text || '/' || rating from public.reviews where id = 990001),
  'false/5', 'customer cannot approve or rewrite their own review');
select is((select count(*) from public.reviews where id = 990002), 1::bigint,
  'customer cannot delete another customer''s review');

-- ---------- guest ----------
set local role anon;
set local request.jwt.claims = '{"role":"anon"}';
select is((select count(*) from public.promo_codes), 0::bigint, 'guest cannot list promo codes');
select is((select count(*) from public.reviews where id in (990001, 990002)), 0::bigint,
  'guest sees no pending reviews');
reset role;

-- ---------- admin ----------
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000c1","role":"authenticated","aal":"aal2"}';

select is((select count(*) from public.reviews where id in (990001, 990002)), 2::bigint,
  'admin sees every pending review');
update public.reviews set approved = true where id = 990001;
delete from public.reviews where id = 990002;
insert into public.promo_codes (code, amount, min_total, max_uses, expires_at)
  values ('T-GIFT50', 50, 500, 1, current_date + 7);
update public.promo_codes set active = false where code = 'T-SECRET10';
select is((select count(*) from public.promo_codes where code in ('T-SECRET10', 'T-GIFT50')), 2::bigint,
  'admin lists and creates promo codes');
reset role;

select is((select count(*) from public.reviews where id = 990002), 0::bigint, 'admin deletes a review');

set local role anon;
set local request.jwt.claims = '{"role":"anon"}';
select is((select count(*) from public.reviews where id = 990001), 1::bigint,
  'a review the admin approved is public');
select is(public.check_promo('T-SECRET10', 1000)->>'ok', 'false', 'a code the admin switched off stops working');
select is((public.check_promo('T-GIFT50', 1000)->>'discount')::numeric, 50::numeric,
  'a code the admin created works at checkout');
select is(public.check_promo('T-GIFT50', 499)->>'ok', 'false', 'and keeps its minimum order');
reset role;

select * from finish();
rollback;
