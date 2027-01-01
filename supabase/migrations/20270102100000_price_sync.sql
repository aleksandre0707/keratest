-- Prices that follow their source shop.
--
-- A product may have a source page (ee.ge or megatechnica.ge). A scheduled
-- runner outside the database reads those pages and hands the readings to
-- price_sync_apply(), which alone decides what changes:
--   * an ordinary change is applied at once;
--   * a jump beyond ±40% is held and applied only if the next run reads the
--     same price again (a typo on the source page does not reach the shop);
--   * an unreadable page changes nothing; after three runs in a row it is
--     reported;
--   * a product the source no longer sells is marked out of stock.
-- The owner is told by Telegram when something needs a look, as with orders.
--
-- The runner holds no database role beyond the public key: both functions ask
-- for a secret kept in app_secrets (key `price_sync`). While it is empty the
-- functions refuse everyone.

create table public.product_sources (
  product_id     bigint primary key references public.products (id) on delete cascade,
  url            text not null
                 check (char_length(url) <= 500 and url ~ '^https://(ee\.ge|www\.megatechnica\.ge)/'),
  pending_price  numeric check (pending_price is null or pending_price > 0),
  fails          int not null default 0,
  last_error     text not null default '' check (char_length(last_error) <= 200),
  checked_at     timestamptz,
  created_at     timestamptz not null default now()
);

create table public.price_sync_runs (
  id        bigint generated always as identity primary key,
  ran_at    timestamptz not null default now(),
  checked   int not null,
  changed   int not null,
  held      int not null,
  failed    int not null
);

create table public.price_sync_log (
  id          bigint generated always as identity primary key,
  run_id      bigint not null references public.price_sync_runs (id) on delete cascade,
  product_id  bigint not null references public.products (id) on delete cascade,
  kind        text not null check (kind in ('price', 'out', 'back', 'held', 'failed')),
  old_price   numeric,
  new_price   numeric,
  note        text not null default '' check (char_length(note) <= 200)
);
create index price_sync_log_run on public.price_sync_log (run_id);

alter table public.product_sources enable row level security;
alter table public.price_sync_runs enable row level security;
alter table public.price_sync_log  enable row level security;

-- Where a price comes from is the shop's business, not the buyer's: admin only.
create policy product_sources_admin on public.product_sources for all
  using (public.is_admin()) with check (public.is_admin());
create policy price_sync_runs_read on public.price_sync_runs for select using (public.is_admin());
create policy price_sync_log_read  on public.price_sync_log  for select using (public.is_admin());

revoke all on public.product_sources, public.price_sync_runs, public.price_sync_log from anon, authenticated;
grant select, insert, update, delete on public.product_sources to authenticated;
grant select on public.price_sync_runs, public.price_sync_log to authenticated;

create function public.price_sync_key_ok(p_key text) returns boolean
language plpgsql stable security definer set search_path = public as $$
declare v_secret text;
begin
  select value into v_secret from public.app_secrets where key = 'price_sync';
  return coalesce(v_secret, '') <> '' and char_length(v_secret) >= 24 and p_key = v_secret;
end $$;

-- What the runner has to read.
create function public.price_sync_sources(p_key text)
returns table (product_id bigint, url text)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.price_sync_key_ok(p_key) then
    raise exception 'წვდომა არ გაქვს' using errcode = '42501';
  end if;
  return query
    select s.product_id, s.url from public.product_sources s
    join public.products p on p.id = s.product_id
    where p.active order by s.product_id;
end $$;

-- p_rows: [{ "id": 1, "ok": true, "price": 999, "old_price": 1299, "in_stock": true },
--          { "id": 2, "ok": false, "error": "HTTP 503" }]
create function public.price_sync_apply(p_key text, p_rows jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  r          jsonb;
  v_run      bigint;
  v_id       bigint;
  v_src      public.product_sources%rowtype;
  v_price    numeric;
  v_stock    text;
  v_new      numeric;
  v_old      numeric;
  v_checked  int := 0;
  v_changed  int := 0;
  v_held     int := 0;
  v_failed   int := 0;
  v_alarm    int := 0;   -- pages unreadable three runs in a row, reported once
  v_lines    text := '';
begin
  if not public.price_sync_key_ok(p_key) then
    raise exception 'წვდომა არ გაქვს' using errcode = '42501';
  end if;
  if jsonb_typeof(p_rows) is distinct from 'array' or jsonb_array_length(p_rows) > 5000 then
    raise exception 'არასწორი მონაცემები';
  end if;

  insert into public.price_sync_runs (checked, changed, held, failed) values (0, 0, 0, 0)
  returning id into v_run;

  for r in select * from jsonb_array_elements(p_rows) loop
    v_id := (r->>'id')::bigint;
    select * into v_src from public.product_sources where product_id = v_id for update;
    continue when not found;
    select price, stock_status into v_price, v_stock from public.products where id = v_id for update;
    v_checked := v_checked + 1;

    if coalesce((r->>'ok')::boolean, false) is not true then
      v_failed := v_failed + 1;
      update public.product_sources
         set fails = fails + 1, last_error = left(coalesce(r->>'error', ''), 200), checked_at = now()
       where product_id = v_id;
      insert into public.price_sync_log (run_id, product_id, kind, note)
      values (v_run, v_id, 'failed', left(coalesce(r->>'error', ''), 200));
      if v_src.fails + 1 = 3 then v_alarm := v_alarm + 1; end if;
      continue;
    end if;

    -- The source no longer sells it.
    if coalesce((r->>'in_stock')::boolean, true) is not true then
      if v_stock <> 'out' then
        update public.products set stock_status = 'out' where id = v_id;
        insert into public.price_sync_log (run_id, product_id, kind) values (v_run, v_id, 'out');
        v_changed := v_changed + 1;
      end if;
      update public.product_sources
         set fails = 0, last_error = '', pending_price = null, checked_at = now()
       where product_id = v_id;
      continue;
    end if;

    v_new := round((r->>'price')::numeric, 2);
    v_old := round((r->>'old_price')::numeric, 2);
    if v_new is null or v_new < 1 or v_new > 1000000 then
      v_failed := v_failed + 1;
      update public.product_sources
         set fails = fails + 1, last_error = 'ფასი ვერ წაიკითხა', checked_at = now()
       where product_id = v_id;
      insert into public.price_sync_log (run_id, product_id, kind, note)
      values (v_run, v_id, 'failed', 'ფასი ვერ წაიკითხა');
      if v_src.fails + 1 = 3 then v_alarm := v_alarm + 1; end if;
      continue;
    end if;
    if v_old is null or v_old <= v_new then v_old := null; end if;

    if v_new <> v_price and (v_new < v_price * 0.6 or v_new > v_price * 1.4)
       and v_src.pending_price is distinct from v_new then
      -- A jump: keep the old price until the next run reads the same one again.
      v_held := v_held + 1;
      update public.product_sources
         set pending_price = v_new, fails = 0, last_error = '', checked_at = now()
       where product_id = v_id;
      insert into public.price_sync_log (run_id, product_id, kind, old_price, new_price)
      values (v_run, v_id, 'held', v_price, v_new);
      v_lines := v_lines || E'\n• ' || (select brand || ' ' || model from public.products where id = v_id)
                 || ': ' || v_price || ' → ' || v_new || ' ₾';
      continue;
    end if;

    if v_new <> v_price then
      insert into public.price_sync_log (run_id, product_id, kind, old_price, new_price)
      values (v_run, v_id, 'price', v_price, v_new);
      v_changed := v_changed + 1;
    end if;
    if v_stock = 'out' then
      insert into public.price_sync_log (run_id, product_id, kind) values (v_run, v_id, 'back');
      if v_new = v_price then v_changed := v_changed + 1; end if;
    end if;
    update public.products
       set price = v_new, old_price = v_old,
           stock_status = case when stock_status = 'out' then 'in_stock' else stock_status end
     where id = v_id
       and (price <> v_new or old_price is distinct from v_old or stock_status = 'out');
    update public.product_sources
       set pending_price = null, fails = 0, last_error = '', checked_at = now()
     where product_id = v_id;
  end loop;

  update public.price_sync_runs
     set checked = v_checked, changed = v_changed, held = v_held, failed = v_failed
   where id = v_run;

  -- Tell the owner only when something needs a look.
  if v_checked > 0 and v_failed * 3 >= v_checked then
    perform public.notify_telegram('⚠️ ფასების განახლება: ' || v_failed || ' / ' || v_checked
      || ' პროდუქტის გვერდი ვერ წაიკითხა. შესაძლოა წყაროს საიტი შეიცვალა ან დაგვბლოკა. ფასები არ შეცვლილა.');
  elsif v_alarm > 0 then
    perform public.notify_telegram('⚠️ ფასების განახლება: ' || v_alarm
      || ' პროდუქტის გვერდი სამჯერ ზედიზედ ვერ წაიკითხა. ნახეთ ადმინში „ფასების განახლება“.');
  end if;
  if v_held > 0 then
    perform public.notify_telegram('ℹ️ ფასების განახლება: უჩვეულოდ დიდი ცვლილება, ძველი ფასი დროებით დარჩა '
      || '(გამოიყენება, თუ შემდეგი შემოწმებაც იმავეს აჩვენებს):' || left(v_lines, 1500));
  end if;

  return jsonb_build_object('run', v_run, 'checked', v_checked, 'changed', v_changed,
                            'held', v_held, 'failed', v_failed);
end $$;

-- For the admin page: is the secret set, and when did the runner last report?
create function public.admin_price_sync_status()
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then
    raise exception 'წვდომა არ გაქვს' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'key', exists (select 1 from public.app_secrets where key = 'price_sync' and char_length(value) >= 24),
    'sources', (select count(*) from public.product_sources s
                join public.products p on p.id = s.product_id where p.active),
    'last_run', (select max(ran_at) from public.price_sync_runs));
end $$;

revoke execute on function public.price_sync_key_ok(text)          from public, anon, authenticated;
revoke execute on function public.admin_price_sync_status()        from public, anon;
grant  execute on function public.admin_price_sync_status()        to authenticated;
-- The runner signs in with nothing but the public key and the secret.
revoke execute on function public.price_sync_sources(text)         from public;
revoke execute on function public.price_sync_apply(text, jsonb)    from public;
grant  execute on function public.price_sync_sources(text)         to anon, authenticated;
grant  execute on function public.price_sync_apply(text, jsonb)    to anon, authenticated;
