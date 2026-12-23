-- Only admins may put files into the product photo bucket.
begin;
select plan(9);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000d1', 'admin-img@example.com'),
  ('00000000-0000-0000-0000-0000000000d2', 'buyer-img@example.com');
update public.profiles set is_admin = true where id = '00000000-0000-0000-0000-0000000000d1';

select is(
  (select public::text || '/' || file_size_limit from storage.buckets where id = 'product-images'),
  'true/4194304', 'the bucket is public for reading and capped at 4 MB');
select is(
  (select allowed_mime_types from storage.buckets where id = 'product-images'),
  array['image/jpeg', 'image/png', 'image/webp', 'image/avif'], 'the bucket takes pictures only');

-- ---------- guest ----------
set local role anon;
set local request.jwt.claims = '{"role":"anon"}';
select throws_ok(
  $$insert into storage.objects (bucket_id, name) values ('product-images', 'products/guest.webp')$$,
  '42501', null, 'guest cannot upload');
reset role;

-- ---------- customer ----------
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000d2","role":"authenticated"}';
select throws_ok(
  $$insert into storage.objects (bucket_id, name) values ('product-images', 'products/buyer.webp')$$,
  '42501', null, 'customer cannot upload');
reset role;

-- ---------- admin ----------
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000d1","role":"authenticated","aal":"aal2"}';
select lives_ok(
  $$insert into storage.objects (bucket_id, name) values ('product-images', 'products/admin.webp')$$,
  'admin uploads');
select throws_ok(
  $$insert into storage.objects (bucket_id, name) values ('some-other-bucket', 'x.webp')$$,
  null, null, 'admin rights do not reach other buckets');
select is((select count(*) from storage.objects where bucket_id = 'product-images' and name = 'products/admin.webp'),
  1::bigint, 'admin can list the bucket, to find photos nothing uses');
reset role;

-- ---------- listing stays closed to everyone else ----------
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000d2","role":"authenticated"}';
select is((select count(*) from storage.objects where bucket_id = 'product-images'), 0::bigint,
  'customer cannot list the bucket');
reset role;
set local role anon;
set local request.jwt.claims = '{"role":"anon"}';
select is((select count(*) from storage.objects where bucket_id = 'product-images'), 0::bigint,
  'guest cannot list the bucket');
reset role;

select * from finish();
rollback;
