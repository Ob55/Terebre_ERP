-- Add wellness onboarding fields to health_profiles and customers.
alter table public.health_profiles add column if not exists weight_target_kg numeric(5,1);
alter table public.health_profiles add column if not exists family_history text[] default '{}';
alter table public.health_profiles add column if not exists wellness_goals text;

alter table public.customers add column if not exists onboarded_at timestamptz;

-- Customers can upsert their own health_profiles row.
create policy customer_upsert_own_health on public.health_profiles
  for all to authenticated
  using (
    customer_id in (select customer_id from public.profiles where id = auth.uid() and role = 'customer')
  )
  with check (
    customer_id in (select customer_id from public.profiles where id = auth.uid() and role = 'customer')
  );

-- Customers can update their own onboarded_at.
create policy customer_set_onboarded on public.customers
  for update to authenticated
  using (
    id in (select customer_id from public.profiles where id = auth.uid() and role = 'customer')
  )
  with check (
    id in (select customer_id from public.profiles where id = auth.uid() and role = 'customer')
  );
