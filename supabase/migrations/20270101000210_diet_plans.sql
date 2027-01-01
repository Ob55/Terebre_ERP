-- Diet plans assigned by consultants to customers.
create table if not exists public.diet_plans (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  customer_id uuid not null references public.customers(id) on delete cascade,
  created_by uuid references auth.users(id),
  created_by_name text,
  title text not null default 'Diet Plan',
  notes text,
  meals jsonb default '[]'::jsonb
);

create index if not exists diet_plans_customer_idx on public.diet_plans(customer_id);

alter table public.diet_plans enable row level security;

create policy "Customers read own diet plans" on public.diet_plans
  for select using (
    customer_id in (select customer_id from public.profiles where id = auth.uid())
  );

create policy "Staff manage diet plans" on public.diet_plans
  for all using (public.is_staff());
