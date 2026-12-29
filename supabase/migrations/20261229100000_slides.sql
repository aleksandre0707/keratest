-- Home page slides managed from the admin panel.
--
-- When at least one slide is switched on, the home page shows these instead of
-- the automatic "biggest discounts" slides. A slide only links inside the
-- site: the address must be a path, never another host.

create table public.slides (
  id          bigint generated always as identity primary key,
  label       text not null default '' check (char_length(label) <= 40),
  title       text not null check (char_length(title) between 1 and 80),
  note        text not null default '' check (char_length(note) <= 160),
  href        text not null check (char_length(href) <= 300 and href ~ '^/([^/\\].*)?$'),
  image_url   text not null default '' check (char_length(image_url) <= 500),
  sort        int not null default 0 check (sort between -1000 and 1000),
  active      boolean not null default true,
  created_at  timestamptz not null default now()
);

alter table public.slides enable row level security;

-- Visitors see what is switched on; the admin sees everything.
create policy slides_read on public.slides for select
  using (active or public.is_admin());
create policy slides_insert on public.slides for insert
  with check (public.is_admin());
create policy slides_update on public.slides for update
  using (public.is_admin()) with check (public.is_admin());
create policy slides_delete on public.slides for delete
  using (public.is_admin());

-- Supabase grants everything on a new table; keep only what is used.
revoke all on public.slides from anon, authenticated;
grant select on public.slides to anon, authenticated;
grant insert, update, delete on public.slides to authenticated;
