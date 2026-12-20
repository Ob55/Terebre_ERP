-- Commission statements per PRD 6.18.11
create table if not exists public.commission_statements (
  id uuid primary key default gen_random_uuid(),
  agent_id uuid references public.agents(id) not null,
  period_start date not null,
  period_end date not null,
  total_sales numeric(12,2) default 0,
  commission_rate numeric(5,2) default 0,
  commission_amount numeric(12,2) default 0,
  status text not null default 'draft',
  approved_by uuid references public.profiles(id),
  paid_at timestamptz,
  payment_ref text,
  created_at timestamptz default now()
);
alter table public.commission_statements enable row level security;
create policy "staff_read_commissions" on public.commission_statements for select to authenticated
  using (exists (select 1 from public.profiles where id = auth.uid() and role in ('admin','lead','finance','viewer') and active));
create policy "admin_write_commissions" on public.commission_statements for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- Commission statement lines
create table if not exists public.commission_lines (
  id uuid primary key default gen_random_uuid(),
  statement_id uuid references public.commission_statements(id) not null,
  invoice_id uuid references public.invoices(id),
  invoice_no text,
  customer_name text,
  sale_amount numeric(12,2) default 0,
  commission numeric(12,2) default 0,
  created_at timestamptz default now()
);
alter table public.commission_lines enable row level security;
create policy "staff_read_commission_lines" on public.commission_lines for select to authenticated
  using (exists (select 1 from public.profiles where id = auth.uid() and role in ('admin','lead','finance','viewer') and active));

-- Wellness scores per PRD 6.16
create table if not exists public.wellness_scores (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid references public.customers(id) not null,
  score integer not null check (score between 0 and 100),
  components jsonb default '{}',
  assessed_at timestamptz default now(),
  assessed_by uuid references public.profiles(id)
);
alter table public.wellness_scores enable row level security;
create policy "staff_read_wellness" on public.wellness_scores for select to authenticated
  using (exists (select 1 from public.profiles where id = auth.uid() and role in ('admin','lead','care','viewer') and active));
create policy "care_write_wellness" on public.wellness_scores for insert to authenticated
  with check (exists (select 1 from public.profiles where id = auth.uid() and role in ('admin','lead','care') and active));

-- Care notes per PRD 6.19
create table if not exists public.care_notes (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid references public.customers(id) not null,
  note_type text not null default 'general',
  content text not null,
  created_by uuid references public.profiles(id),
  created_at timestamptz default now()
);
alter table public.care_notes enable row level security;
create policy "care_read_notes" on public.care_notes for select to authenticated
  using (exists (select 1 from public.profiles where id = auth.uid() and role in ('admin','lead','care') and active));
create policy "care_write_notes" on public.care_notes for insert to authenticated
  with check (exists (select 1 from public.profiles where id = auth.uid() and role in ('admin','lead','care') and active));

-- Action plans per PRD 6.19
create table if not exists public.action_plans (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid references public.customers(id) not null,
  title text not null,
  goals jsonb default '[]',
  products jsonb default '[]',
  diet_guidance text,
  exercise text,
  review_date date,
  status text default 'active',
  created_by uuid references public.profiles(id),
  created_at timestamptz default now()
);
alter table public.action_plans enable row level security;
create policy "care_read_plans" on public.action_plans for select to authenticated
  using (exists (select 1 from public.profiles where id = auth.uid() and role in ('admin','lead','care') and active));
create policy "care_write_plans" on public.action_plans for all to authenticated
  using (exists (select 1 from public.profiles where id = auth.uid() and role in ('admin','lead','care') and active))
  with check (exists (select 1 from public.profiles where id = auth.uid() and role in ('admin','lead','care') and active));

-- Food diary per PRD 6.16
create table if not exists public.food_diary (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid references public.customers(id) not null,
  meal_date date not null default current_date,
  meal_type text not null,
  description text not null,
  score integer,
  feedback text,
  created_at timestamptz default now()
);
alter table public.food_diary enable row level security;
create policy "care_read_diary" on public.food_diary for select to authenticated
  using (exists (select 1 from public.profiles where id = auth.uid() and role in ('admin','lead','care') and active));
create policy "care_write_diary" on public.food_diary for insert to authenticated
  with check (exists (select 1 from public.profiles where id = auth.uid() and role in ('admin','lead','care') and active));

-- Diet food lists per PRD 6.16
create table if not exists public.food_lists (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  category text not null,
  recommendation text not null default 'enjoy',
  condition_tags text[] default '{}',
  notes text,
  created_at timestamptz default now()
);
alter table public.food_lists enable row level security;
create policy "all_read_foods" on public.food_lists for select to authenticated using (true);
create policy "admin_write_foods" on public.food_lists for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- Lab results per PRD 6.19
create table if not exists public.lab_results (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid references public.customers(id) not null,
  test_type text not null,
  result_value text,
  result_unit text,
  reference_range text,
  lab_partner_id uuid,
  test_date date not null,
  notes text,
  uploaded_by uuid references public.profiles(id),
  created_at timestamptz default now()
);
alter table public.lab_results enable row level security;
create policy "care_read_labs" on public.lab_results for select to authenticated
  using (exists (select 1 from public.profiles where id = auth.uid() and role in ('admin','lead','care') and active));
create policy "care_write_labs" on public.lab_results for insert to authenticated
  with check (exists (select 1 from public.profiles where id = auth.uid() and role in ('admin','lead','care') and active));

-- Seed food lists with common items
insert into public.food_lists (name, category, recommendation, condition_tags) values
  ('Brown rice', 'Grains', 'enjoy', '{diabetes,general}'),
  ('White rice', 'Grains', 'limit', '{diabetes}'),
  ('Ugali (white maize)', 'Grains', 'limit', '{diabetes}'),
  ('Ugali (millet)', 'Grains', 'enjoy', '{diabetes,general}'),
  ('Sweet potato', 'Roots', 'enjoy', '{general}'),
  ('Cassava', 'Roots', 'moderate', '{diabetes}'),
  ('Spinach', 'Vegetables', 'enjoy', '{general,diabetes,hypertension}'),
  ('Sukuma wiki (kale)', 'Vegetables', 'enjoy', '{general,diabetes,hypertension}'),
  ('Avocado', 'Fruits', 'enjoy', '{general,diabetes}'),
  ('Mango', 'Fruits', 'moderate', '{diabetes}'),
  ('Banana', 'Fruits', 'moderate', '{diabetes}'),
  ('Watermelon', 'Fruits', 'limit', '{diabetes}'),
  ('Chicken', 'Proteins', 'enjoy', '{general}'),
  ('Beef', 'Proteins', 'moderate', '{hypertension,gout}'),
  ('Fish (tilapia)', 'Proteins', 'enjoy', '{general,diabetes}'),
  ('Eggs', 'Proteins', 'enjoy', '{general}'),
  ('Full-cream milk', 'Dairy', 'moderate', '{diabetes}'),
  ('Yoghurt (plain)', 'Dairy', 'enjoy', '{general}'),
  ('Githeri', 'Mixed', 'enjoy', '{general,diabetes}'),
  ('Chips (french fries)', 'Fast food', 'limit', '{diabetes,hypertension}'),
  ('Soda', 'Drinks', 'avoid', '{diabetes,general}'),
  ('Fresh juice (no sugar)', 'Drinks', 'enjoy', '{general}'),
  ('Black tea (no sugar)', 'Drinks', 'enjoy', '{general,diabetes}'),
  ('Water', 'Drinks', 'enjoy', '{general}')
on conflict do nothing;

-- Customer tier/membership per PRD 6.19
alter table public.customers add column if not exists tier text default 'bronze';
alter table public.customers add column if not exists loyalty_points integer default 0;
alter table public.customers add column if not exists household_id uuid;
alter table public.customers add column if not exists wellness_score integer;
alter table public.customers add column if not exists last_wellness_date date;

-- Points ledger per PRD 6.19
create table if not exists public.points_ledger (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid references public.customers(id) not null,
  change integer not null,
  reason text not null,
  reference_type text,
  reference_id uuid,
  balance_after integer not null,
  created_at timestamptz default now()
);
alter table public.points_ledger enable row level security;
create policy "staff_read_points" on public.points_ledger for select to authenticated
  using (exists (select 1 from public.profiles where id = auth.uid() and role in ('admin','lead','care','viewer') and active));
create policy "staff_write_points" on public.points_ledger for insert to authenticated
  with check (exists (select 1 from public.profiles where id = auth.uid() and role in ('admin','lead','care') and active));

-- Households per PRD 6.19
create table if not exists public.households (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  primary_member_id uuid references public.customers(id),
  created_at timestamptz default now()
);
alter table public.households enable row level security;
create policy "staff_read_households" on public.households for select to authenticated
  using (exists (select 1 from public.profiles where id = auth.uid() and role in ('admin','lead','care','viewer') and active));
create policy "staff_write_households" on public.households for all to authenticated
  using (exists (select 1 from public.profiles where id = auth.uid() and role in ('admin','lead','care') and active))
  with check (exists (select 1 from public.profiles where id = auth.uid() and role in ('admin','lead','care') and active));

-- Batch traceability public page data per PRD 6.18.2
create table if not exists public.batch_recalls (
  id uuid primary key default gen_random_uuid(),
  batch_id uuid references public.batches(id) not null,
  reason text not null,
  severity text not null default 'voluntary',
  status text not null default 'initiated',
  initiated_by uuid references public.profiles(id),
  initiated_at timestamptz default now(),
  resolved_at timestamptz,
  resolution_notes text
);
alter table public.batch_recalls enable row level security;
create policy "staff_read_recalls" on public.batch_recalls for select to authenticated
  using (exists (select 1 from public.profiles where id = auth.uid() and role in ('admin','lead','viewer') and active));
create policy "admin_write_recalls" on public.batch_recalls for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- Product price history per PRD 6.3
create table if not exists public.price_history (
  id uuid primary key default gen_random_uuid(),
  product_id uuid references public.products(id) not null,
  old_price numeric(12,2),
  new_price numeric(12,2) not null,
  changed_by uuid references public.profiles(id),
  changed_at timestamptz default now()
);
alter table public.price_history enable row level security;
create policy "staff_read_prices" on public.price_history for select to authenticated
  using (exists (select 1 from public.profiles where id = auth.uid() and role in ('admin','lead','viewer') and active));

-- Subscription logs per PRD 6.13
create table if not exists public.subscription_logs (
  id uuid primary key default gen_random_uuid(),
  subscription_id uuid references public.subscriptions(id) not null,
  event text not null,
  details text,
  created_at timestamptz default now()
);
alter table public.subscription_logs enable row level security;
create policy "staff_read_sub_logs" on public.subscription_logs for select to authenticated
  using (exists (select 1 from public.profiles where id = auth.uid() and role in ('admin','lead','viewer') and active));
