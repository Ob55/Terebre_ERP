-- Signing up must never grant staff access. Self sign-up goes straight to Supabase Auth with the public key,
-- and new accounts without a role became active viewers, who can read every customer and invoice.
-- Now they start switched off. Registration turns them into customers; an admin's invite sets the role.
-- Existing accounts are not changed.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, full_name, role, supplier_id, active)
  values (
    new.id, new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    coalesce((new.raw_app_meta_data ->> 'app_role')::public.user_role, 'viewer'),
    nullif(new.raw_app_meta_data ->> 'supplier_id', '')::uuid,
    new.raw_app_meta_data ->> 'app_role' is not null
  )
  on conflict (id) do nothing;
  return new;
end $$;
