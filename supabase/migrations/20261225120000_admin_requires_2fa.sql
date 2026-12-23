-- Stage 4.3: admin rights need a second factor.
--
-- is_admin() decides every admin policy, storage rule and admin function. It
-- now also requires that the session was confirmed with a code from an
-- authenticator app (assurance level aal2). A stolen or guessed admin
-- password alone opens nothing: not the panel, and not the API either.
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select is_admin from public.profiles where id = auth.uid()), false)
     and coalesce(auth.jwt() ->> 'aal', '') = 'aal2';
$$;
