-- Stage 3.7: shop settings in the admin panel.
--
-- public.settings is readable by everyone (the shop shows delivery prices), so
-- the Telegram chat id did not belong there: any visitor could read it through
-- the API. It moves to a table only admins can reach.

create table public.admin_settings (
  id                int primary key default 1 check (id = 1),
  telegram_chat_id  text not null default '' check (length(telegram_chat_id) <= 64),
  updated_at        timestamptz not null default now()
);
insert into public.admin_settings (id, telegram_chat_id)
select 1, coalesce(telegram_chat_id, '') from public.settings where id = 1;

alter table public.admin_settings enable row level security;
create policy admin_settings_read on public.admin_settings for select
  using (public.is_admin());
create policy admin_settings_write on public.admin_settings for update
  using (public.is_admin()) with check (public.is_admin());
revoke all on public.admin_settings from anon;
revoke insert, delete, truncate on public.admin_settings from authenticated;

create or replace function public.notify_telegram(p_text text)
returns void language plpgsql security definer set search_path = public as $$
declare tok text; chat text;
begin
  select value into tok from public.app_secrets where key = 'telegram_bot_token';
  select telegram_chat_id into chat from public.admin_settings where id = 1;
  if coalesce(tok,'') = '' or coalesce(chat,'') = '' then return; end if;
  begin
    perform net.http_post(
      url := 'https://api.telegram.org/bot' || tok || '/sendMessage',
      body := jsonb_build_object('chat_id', chat, 'text', p_text),
      headers := '{"Content-Type":"application/json"}'::jsonb);
  exception when others then null;  -- a notification failure must never block an order
  end;
end $$;

alter table public.settings drop column telegram_chat_id;

-- Delivery prices can never go negative, whoever writes them.
alter table public.settings
  add constraint settings_amounts_chk check (
    free_delivery_from >= 0 and fee_tbilisi >= 0 and fee_regions >= 0
  );

-- Whether notifications can go out, without revealing the bot token.
create function public.admin_telegram_status()
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then
    raise exception 'admins only' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'token', exists (select 1 from public.app_secrets where key = 'telegram_bot_token' and value <> ''),
    'chat', exists (select 1 from public.admin_settings where id = 1 and telegram_chat_id <> ''));
end $$;

-- Queues a test message; false when the token or the chat id is missing.
create function public.admin_test_telegram()
returns boolean language plpgsql security definer set search_path = public as $$
declare status jsonb;
begin
  status := public.admin_telegram_status();
  if not ((status->>'token')::boolean and (status->>'chat')::boolean) then return false; end if;
  perform public.notify_telegram('✅ kera.ge: სატესტო შეტყობინება ადმინ-პანელიდან');
  return true;
end $$;

revoke execute on function public.admin_telegram_status() from public, anon;
revoke execute on function public.admin_test_telegram()   from public, anon;
grant  execute on function public.admin_telegram_status() to authenticated;
grant  execute on function public.admin_test_telegram()   to authenticated;
