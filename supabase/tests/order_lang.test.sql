begin;
select plan(7);

-- The gate is not the subject here.
delete from public.app_secrets where key = 'site_gate';

select is(public.request_lang(), 'ka', 'without a request the language is Georgian');
select set_config('request.headers', '{"x-kera-lang":"en"}', true);
select is(public.request_lang(), 'en', 'the site can name English');
select set_config('request.headers', '{"x-kera-lang":"ru"}', true);
select is(public.request_lang(), 'ka', 'an unknown language falls back to Georgian');

select ok(
  not has_function_privilege('anon', 'public.request_lang()', 'execute')
  and not has_function_privilege('authenticated', 'public.request_lang()', 'execute'),
  'the helper is not callable through the API'
);

-- A guest order placed through the API with the English header.
set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
select set_config('request.headers', '{"x-kera-lang":"en"}', true);
select set_config('test.en', (public.place_order(
  (select jsonb_build_array(jsonb_build_object('product_id', min(id), 'qty', 1)) from public.products where active),
  '{"name":"Test Buyer","phone":"555010101","city":"Tbilisi","address":"Street 1"}'::jsonb,
  'საბანკო გადარიცხვა', null) ->> 'number'), true);
select set_config('request.headers', '{}', true);
select set_config('test.ka', (public.place_order(
  (select jsonb_build_array(jsonb_build_object('product_id', min(id), 'qty', 1)) from public.products where active),
  '{"name":"ტესტ მყიდველი","phone":"555010102","city":"თბილისი","address":"ქუჩა 1"}'::jsonb,
  'საბანკო გადარიცხვა', null) ->> 'number'), true);
reset role;

select is((select lang from public.orders where number = current_setting('test.en')), 'en',
  'an order placed from the English site remembers it');
select is((select lang from public.orders where number = current_setting('test.ka')), 'ka',
  'an order without the header is Georgian');
select throws_ok(
  $$update public.orders set lang = 'de' where number = current_setting('test.en')$$,
  '23514', null, 'only the two languages are stored'
);

select * from finish();
rollback;
