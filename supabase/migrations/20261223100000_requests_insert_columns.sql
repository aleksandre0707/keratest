-- Customers submit price / sourcing requests straight into public.requests.
-- The insert policy only checked user_id, so a caller could also set the
-- columns that belong to the shop: status, admin_note, seen, created_at, id.
-- Limit inserts to the columns a customer fills in, and bound their size.

revoke insert on public.requests from anon, authenticated;
grant insert (user_id, kind, customer_name, phone, company, tax_id, city, note, items)
  on public.requests to anon, authenticated;

alter table public.requests
  add constraint requests_items_shape
    check (jsonb_typeof(items) = 'array'
           and jsonb_array_length(items) between 1 and 50
           and pg_column_size(items) <= 20000) not valid,
  add constraint requests_text_lengths
    check (char_length(customer_name) between 1 and 100
           and char_length(phone) <= 30
           and char_length(company) <= 120
           and char_length(tax_id) <= 30
           and char_length(city) <= 60
           and char_length(note) <= 1000) not valid;
-- "not valid": new rows are checked; rows from before this migration are left as they are.
