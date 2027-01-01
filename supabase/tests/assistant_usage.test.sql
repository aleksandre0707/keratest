-- The assistant's daily counter: only the site bumps it, only admins read it.
begin;
select plan(8);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000a7', 'admin-chat@example.com');
update public.profiles set is_admin = true where id = '00000000-0000-0000-0000-0000000000a7';
delete from public.assistant_usage;
insert into public.app_secrets (key, value) values ('site_gate', 'gate-for-the-assistant-test')
  on conflict (key) do update set value = excluded.value;

set local role anon;
set local request.jwt.claims = '{"role":"anon"}';
select throws_ok($$select public.assistant_take(5)$$, '42501', null,
  'a direct call with the public key is refused');
select throws_ok($$select * from public.assistant_usage$$, '42501', null,
  'a guest cannot read the counter');

select set_config('request.headers', '{"x-kera-site":"gate-for-the-assistant-test"}', true);
select ok(public.assistant_take(2), 'the site may count a message');
select ok(public.assistant_take(2), 'and a second one');
select ok(not public.assistant_take(2), 'past the limit the answer is no');
select ok(not public.assistant_take(0), 'a nonsense limit is no');
reset role;

select is((select messages from public.assistant_usage), 2, 'a refused message is not counted');

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a7","role":"authenticated","aal":"aal2"}';
select is((select count(*)::int from public.assistant_usage), 1, 'the admin sees the counter');

select * from finish();
rollback;
