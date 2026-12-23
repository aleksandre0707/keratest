-- Admins may list the product photo bucket, so photos no product uses any
-- more can be found and removed from the admin panel. Everyone else still
-- cannot list it; pictures stay readable by their exact address.
create policy product_images_admin_select on storage.objects for select to authenticated
  using (bucket_id = 'product-images' and public.is_admin());
