-- Home page slides: everyone reads the active ones, only an admin changes them.
begin;
select plan(13);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000f1', 'admin-slides@example.com'),
  ('00000000-0000-0000-0000-0000000000f2', 'buyer-slides@example.com');
update public.profiles set is_admin = true where id = '00000000-0000-0000-0000-0000000000f1';
delete from public.slides;
insert into public.slides (title, href, active) values
  ('ჩანს', '/c/big', true),
  ('დამალულია', '/c/home', false);

-- ---------- guest ----------
set local role anon;
set local request.jwt.claims = '{"role":"anon"}';
select is((select string_agg(title, ',') from public.slides), 'ჩანს', 'guest sees only active slides');
select throws_ok($$insert into public.slides (title, href) values ('x', '/')$$, '42501', null,
  'guest cannot add a slide');
select throws_ok($$update public.slides set title = 'x'$$, '42501', null, 'guest cannot change a slide');
select throws_ok($$delete from public.slides$$, '42501', null, 'guest cannot delete a slide');
reset role;

-- ---------- a customer ----------
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000f2","role":"authenticated"}';
select is((select count(*) from public.slides), 1::bigint, 'customer sees only active slides');
select throws_ok($$insert into public.slides (title, href) values ('x', '/')$$, '42501', null,
  'customer cannot add a slide');
update public.slides set title = 'გატეხილი';
delete from public.slides;
reset role;
select is((select string_agg(title, ',' order by id) from public.slides), 'ჩანს,დამალულია',
  'customer writes change nothing');

-- ---------- an admin with a password only ----------
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000f1","role":"authenticated","aal":"aal1"}';
select throws_ok($$insert into public.slides (title, href) values ('x', '/')$$, '42501', null,
  'an admin without the second factor cannot add a slide');
reset role;

-- ---------- an admin ----------
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000f1","role":"authenticated","aal":"aal2"}';
select is((select count(*) from public.slides), 2::bigint, 'admin sees hidden slides too');
select lives_ok($$insert into public.slides (title, href, label, note) values ('ახალი', '/p/1-x', 'აქცია', 'ტექსტი')$$,
  'admin adds a slide');
select throws_ok($$insert into public.slides (title, href) values ('x', 'https://evil.example/')$$, '23514', null,
  'a slide cannot link to another site');
select throws_ok($$insert into public.slides (title, href) values ('x', '//evil.example/')$$, '23514', null,
  'a slide cannot use a protocol-relative address');
select lives_ok($$delete from public.slides where title = 'ახალი'$$, 'admin deletes a slide');
reset role;

select * from finish();
rollback;
