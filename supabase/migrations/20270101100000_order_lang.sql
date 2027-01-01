-- The language an order was placed in, so that later messages about it
-- (status e-mails) reach the customer in the same language.
--
-- place_order() and redeem_offer() stay as they are: the site names the
-- language in a request header and the column's default reads it. A direct
-- API call may send the header too; it can only choose between the two
-- languages, which decides nothing but the wording of an e-mail.

create function public.request_lang() returns text
language sql stable set search_path = public as $$
  select case
    when coalesce(nullif(current_setting('request.headers', true), '')::jsonb ->> 'x-kera-lang', '') = 'en'
      then 'en'
    else 'ka'
  end
$$;

-- Used only as a column default, inside the functions that create orders.
revoke execute on function public.request_lang() from public, anon, authenticated;

alter table public.orders
  add column lang text not null default public.request_lang()
  constraint orders_lang_known check (lang in ('ka', 'en'));
