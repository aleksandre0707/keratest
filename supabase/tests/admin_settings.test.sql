-- Shop settings are changed by admins only; the Telegram chat id is private.
begin;
select plan(16);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000d1', 'admin-set@example.com'),
  ('00000000-0000-0000-0000-0000000000d2', 'buyer-set@example.com');
update public.profiles set is_admin = true where id = '00000000-0000-0000-0000-0000000000d1';
update public.settings set free_delivery_from = 500, fee_tbilisi = 15, fee_regions = 30;
update public.admin_settings set telegram_chat_id = '111222333';
delete from public.app_secrets where key = 'telegram_bot_token';

select hasnt_column('public', 'settings', 'telegram_chat_id', 'the public settings row carries no chat id');

-- ---------- guest ----------
set local role anon;
set local request.jwt.claims = '{"role":"anon"}';
select is((select fee_tbilisi from public.settings), 15::numeric, 'guest reads delivery prices');
select throws_ok('select * from public.admin_settings', '42501', null, 'guest cannot read admin settings');
select throws_ok('select public.admin_telegram_status()', '42501', null, 'guest cannot ask about Telegram');
select throws_ok('update public.settings set fee_tbilisi = 0', '42501', null, 'guest cannot write settings');
reset role;

-- ---------- a customer ----------
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000d2","role":"authenticated"}';
select is((select count(*) from public.admin_settings), 0::bigint, 'customer cannot read the chat id');
update public.settings set fee_tbilisi = 0, fee_regions = 0, free_delivery_from = 0;
update public.admin_settings set telegram_chat_id = '999';
select throws_ok('select public.admin_telegram_status()', '42501', null, 'customer cannot ask about Telegram');
select throws_ok('select public.admin_test_telegram()', '42501', null, 'customer cannot send a test message');
reset role;

select is((select fee_tbilisi::text || '/' || fee_regions || '/' || free_delivery_from from public.settings),
  '15.00/30.00/500.00', 'neither guest nor customer can change delivery prices');
select is((select telegram_chat_id from public.admin_settings), '111222333', 'customer cannot change the chat id');

-- ---------- admin ----------
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000d1","role":"authenticated","aal":"aal2"}';
update public.settings set fee_tbilisi = 20, fee_regions = 40, free_delivery_from = 700;
update public.admin_settings set telegram_chat_id = '-1001234567890';
select is((select telegram_chat_id from public.admin_settings), '-1001234567890', 'admin changes the chat id');
select is(public.admin_telegram_status(), '{"chat": true, "token": false}'::jsonb,
  'admin sees that the token is missing, never the token');
select is(public.admin_test_telegram(), false, 'no test message without a token');
select throws_ok('update public.settings set fee_regions = -1', '23514', null, 'a negative price is refused');
reset role;

select is(public.delivery_fee(699, 'თბილისი') || '/' || public.delivery_fee(699, 'ბათუმი') || '/' || public.delivery_fee(700, 'ბათუმი'),
  '20.00/40.00/0', 'new orders are charged the prices the admin saved');
select is((select count(*) from public.admin_settings), 1::bigint, 'there is one settings row');

select * from finish();
rollback;
