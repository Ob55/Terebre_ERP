-- Patients may change only their own contact details. The update policy lets them write to their own row,
-- which also holds the discount, credit, points and tier, so the columns are checked here.
-- Runs as the caller: database functions and the server (service_role) are not limited.
create or replace function public.customer_self_update_guard() returns trigger
language plpgsql set search_path = public as $$
declare own text[] := array['phone', 'email', 'location', 'updated_at'];
begin
  if current_user = 'authenticated' and not coalesce(public.can_write(), false)
     and (to_jsonb(new) - own) is distinct from (to_jsonb(old) - own) then
    raise exception 'You can only change your phone, email and location.' using errcode = '42501';
  end if;
  return new;
end $$;

drop trigger if exists customer_self_update_guard on public.customers;
create trigger customer_self_update_guard before update on public.customers
  for each row execute function public.customer_self_update_guard();
