-- The shop assistant (AI chat) is paid per message, so the site keeps a daily
-- count and stops answering past a limit. The counter is bumped only by the
-- site itself: assistant_take() asks from_site(), like placing an order does.

create table public.assistant_usage (
  day       date primary key,
  messages  int not null default 0 check (messages >= 0)
);

alter table public.assistant_usage enable row level security;
create policy assistant_usage_read on public.assistant_usage for select using (public.is_admin());
revoke all on public.assistant_usage from anon, authenticated;
grant select on public.assistant_usage to authenticated;

-- True when today's message fits under the limit (and counts it).
create function public.assistant_take(p_limit int) returns boolean
language plpgsql security definer set search_path = public as $$
declare
  v_day date := (now() at time zone 'Asia/Tbilisi')::date;
  v_ok  boolean;
begin
  if not public.from_site() then
    raise exception 'წვდომა არ გაქვს' using errcode = '42501';
  end if;
  if p_limit is null or p_limit < 1 or p_limit > 100000 then return false; end if;
  insert into public.assistant_usage (day, messages) values (v_day, 1)
  on conflict (day) do update set messages = public.assistant_usage.messages + 1
    where public.assistant_usage.messages < p_limit
  returning true into v_ok;
  return coalesce(v_ok, false);
end $$;

revoke execute on function public.assistant_take(int) from public;
grant  execute on function public.assistant_take(int) to anon, authenticated;
