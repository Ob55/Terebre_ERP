-- CRM Activity Log and Sales Targets (PRD 6.18.4)

-- CRM Activity log: tracks all interactions with a customer
create table if not exists public.crm_activities (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  customer_id uuid not null references public.customers(id),
  activity_type text not null check (activity_type in (
    'call','visit','sms','whatsapp','email','note','follow_up',
    'complaint','order','payment','delivery','refund','care_note'
  )),
  subject text not null,
  body text,
  outcome text,
  follow_up_date date,
  follow_up_done boolean default false,
  created_by uuid references public.profiles(id),
  reference_type text,
  reference_id uuid
);
create index if not exists idx_crm_customer on public.crm_activities(customer_id, created_at desc);
create index if not exists idx_crm_follow_up on public.crm_activities(follow_up_date) where follow_up_done = false;

alter table public.crm_activities enable row level security;
create policy "staff_read_crm" on public.crm_activities for select to authenticated
  using (exists (select 1 from public.profiles where id = auth.uid() and role::text in ('admin','lead','care','viewer') and active));
create policy "staff_write_crm" on public.crm_activities for insert to authenticated
  with check (exists (select 1 from public.profiles where id = auth.uid() and role::text in ('admin','lead','care') and active));

-- Sales targets
create table if not exists public.sales_targets (
  id uuid primary key default gen_random_uuid(),
  period text not null,
  start_date date not null,
  end_date date not null,
  target_revenue numeric(14,2) not null default 0,
  target_orders integer not null default 0,
  target_new_customers integer not null default 0,
  assigned_to uuid references public.profiles(id),
  agent_id uuid references public.agents(id),
  notes text,
  created_at timestamptz not null default now(),
  unique(period, start_date, assigned_to)
);
alter table public.sales_targets enable row level security;
create policy "staff_read_targets" on public.sales_targets for select to authenticated
  using (exists (select 1 from public.profiles where id = auth.uid() and role::text in ('admin','lead','viewer') and active));
create policy "admin_write_targets" on public.sales_targets for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- Customer tags and segments
create table if not exists public.customer_tags (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  color text default '#6b7280',
  created_at timestamptz not null default now()
);
create table if not exists public.customer_tag_map (
  customer_id uuid not null references public.customers(id) on delete cascade,
  tag_id uuid not null references public.customer_tags(id) on delete cascade,
  primary key (customer_id, tag_id)
);
alter table public.customer_tags enable row level security;
alter table public.customer_tag_map enable row level security;
create policy "staff_read_tags" on public.customer_tags for select to authenticated
  using (exists (select 1 from public.profiles where id = auth.uid() and role::text in ('admin','lead','viewer') and active));
create policy "admin_write_tags" on public.customer_tags for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy "staff_read_tag_map" on public.customer_tag_map for select to authenticated
  using (exists (select 1 from public.profiles where id = auth.uid() and role::text in ('admin','lead','viewer') and active));
create policy "staff_write_tag_map" on public.customer_tag_map for all to authenticated
  using (exists (select 1 from public.profiles where id = auth.uid() and role::text in ('admin','lead') and active))
  with check (exists (select 1 from public.profiles where id = auth.uid() and role::text in ('admin','lead') and active));

-- Seed default tags
insert into public.customer_tags (name, color) values
  ('VIP', '#dc2626'),
  ('Wholesale', '#2563eb'),
  ('Agent-referred', '#7c3aed'),
  ('Corporate', '#0d9488'),
  ('Diabetic', '#ea580c'),
  ('Hypertension', '#be123c'),
  ('Regular', '#16a34a')
on conflict (name) do nothing;

-- Customer segments (dynamic filter-based)
create table if not exists public.customer_segments (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  description text,
  filter_rules jsonb not null default '{}',
  auto_refresh boolean default false,
  last_count integer default 0,
  last_refreshed_at timestamptz,
  created_at timestamptz not null default now()
);
alter table public.customer_segments enable row level security;
create policy "staff_read_segments" on public.customer_segments for select to authenticated
  using (exists (select 1 from public.profiles where id = auth.uid() and role::text in ('admin','lead','viewer') and active));
create policy "admin_write_segments" on public.customer_segments for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- Seed segments
insert into public.customer_segments (name, description, filter_rules) values
  ('All active', 'All customers who have ordered in the last 90 days', '{"last_order_days": 90}'),
  ('At risk', 'No order in 60+ days', '{"no_order_days": 60}'),
  ('New this month', 'Created this month', '{"created_this_month": true}'),
  ('Wholesale accounts', 'Wholesale buyers', '{"type": "wholesale"}'),
  ('Health members', 'Has health profile', '{"has_health_profile": true}')
on conflict (name) do nothing;

-- Grants
grant select, insert, update, delete on public.crm_activities to authenticated;
grant select, insert, update, delete on public.sales_targets to authenticated;
grant select, insert, update, delete on public.customer_tags to authenticated;
grant select, insert, update, delete on public.customer_tag_map to authenticated;
grant select, insert, update, delete on public.customer_segments to authenticated;
