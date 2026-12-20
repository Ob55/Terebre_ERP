-- Customer fields expansion per PRD 6.8: county, town, contact channel, introducer
alter table public.customers add column if not exists county text;
alter table public.customers add column if not exists town text;
alter table public.customers add column if not exists contact_channel text;
alter table public.customers add column if not exists introducer_type text;
alter table public.customers add column if not exists introducer_name text;
alter table public.customers add column if not exists introducer_phone text;
alter table public.customers add column if not exists introducer_customer_id uuid references public.customers(id);
alter table public.customers add column if not exists introducer_agent_id uuid references public.agents(id);
alter table public.customers add column if not exists credit_approved boolean default false;
alter table public.customers add column if not exists language text default 'en';

-- Product fields per PRD 6.3
alter table public.products add column if not exists product_line text;
alter table public.products add column if not exists sell_online boolean default false;
alter table public.products add column if not exists cleared_for_sale boolean default false;
alter table public.products add column if not exists kebs_permit_ref text;
alter table public.products add column if not exists min_order_qty integer default 1;
alter table public.products add column if not exists member_discount_pct numeric(5,2) default 0;

-- Sales order source tracking per PRD 6.15
alter table public.sales_orders add column if not exists source text default 'staff';
alter table public.sales_orders add column if not exists expires_at timestamptz;
alter table public.sales_orders add column if not exists agent_id uuid references public.agents(id);

-- Delivery note tracking per PRD 6.18.7
alter table public.delivery_notes add column if not exists rider_id uuid references public.riders(id);
alter table public.delivery_notes add column if not exists zone_id uuid references public.delivery_zones(id);
alter table public.delivery_notes add column if not exists delivery_code text;
alter table public.delivery_notes add column if not exists dispatched_at timestamptz;
alter table public.delivery_notes add column if not exists delivery_status text default 'pending';
alter table public.delivery_notes add column if not exists failed_reason text;
alter table public.delivery_notes add column if not exists proof_photo text;
alter table public.delivery_notes add column if not exists delivery_option text default 'door';

-- Campaigns table per PRD 6.17
create table if not exists public.campaigns (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  audience_filter jsonb default '{}',
  channel text not null default 'sms',
  template_id uuid references public.message_templates(id),
  offer_id uuid references public.offers(id),
  send_at timestamptz,
  drafted_by uuid references public.profiles(id),
  approved_by uuid references public.profiles(id),
  status text not null default 'draft',
  est_cost numeric(12,2) default 0,
  sent_count integer default 0,
  delivered_count integer default 0,
  clicked_count integer default 0,
  created_at timestamptz default now()
);
alter table public.campaigns enable row level security;
create policy "staff_read_campaigns" on public.campaigns for select to authenticated
  using (exists (select 1 from public.profiles where id = auth.uid() and role in ('admin','lead','viewer') and active));
create policy "admin_write_campaigns" on public.campaigns for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- Automations table per PRD 6.17
create table if not exists public.automations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  trigger text not null,
  template_id uuid references public.message_templates(id),
  kind text not null default 'service',
  active boolean default false,
  delay_rule jsonb,
  created_at timestamptz default now()
);
alter table public.automations enable row level security;
create policy "staff_read_automations" on public.automations for select to authenticated
  using (exists (select 1 from public.profiles where id = auth.uid() and role in ('admin','lead','viewer') and active));
create policy "admin_write_automations" on public.automations for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- Seed automations per PRD 6.17
insert into public.automations (name, trigger, kind) values
  ('Refill reminder', 'pack_runs_out_5d', 'service'),
  ('Restock nudge', 'no_order_reorder_interval', 'marketing'),
  ('How is it going?', 'delivered_7d', 'service'),
  ('Cart abandoned', 'cart_abandoned_24h', 'marketing'),
  ('Win-back', 'no_order_60d', 'marketing'),
  ('New product alert', 'product_cleared', 'marketing'),
  ('Birthday offer', 'birthday', 'marketing'),
  ('Appointment no-show', 'appointment_noshow', 'service'),
  ('Retest due', 'retest_due', 'service'),
  ('Check-in due', 'checkin_due', 'service')
on conflict do nothing;

-- Budgets table per PRD 6.20
create table if not exists public.budgets (
  id uuid primary key default gen_random_uuid(),
  month date not null,
  category_id uuid references public.expense_categories(id),
  amount numeric(12,2) not null default 0,
  created_at timestamptz default now(),
  unique(month, category_id)
);
alter table public.budgets enable row level security;
create policy "staff_read_budgets" on public.budgets for select to authenticated
  using (exists (select 1 from public.profiles where id = auth.uid() and role in ('admin','lead','viewer') and active));
create policy "admin_write_budgets" on public.budgets for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- Cost centres per PRD 6.20
create table if not exists public.cost_centres (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  type text default 'general',
  owner_id uuid references public.profiles(id),
  active boolean default true,
  created_at timestamptz default now()
);
alter table public.cost_centres enable row level security;
create policy "staff_read_cost_centres" on public.cost_centres for select to authenticated
  using (exists (select 1 from public.profiles where id = auth.uid() and role in ('admin','lead','viewer') and active));
create policy "admin_write_cost_centres" on public.cost_centres for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- Delivery events timeline per PRD 6.18.7
create table if not exists public.delivery_events (
  id uuid primary key default gen_random_uuid(),
  delivery_note_id uuid references public.delivery_notes(id) not null,
  status text not null,
  at timestamptz default now(),
  by_user uuid references public.profiles(id),
  location text,
  note text,
  photo_path text
);
alter table public.delivery_events enable row level security;
create policy "staff_read_delivery_events" on public.delivery_events for select to authenticated
  using (exists (select 1 from public.profiles where id = auth.uid() and role in ('admin','lead','viewer') and active));
create policy "staff_write_delivery_events" on public.delivery_events for insert to authenticated
  with check (exists (select 1 from public.profiles where id = auth.uid() and role in ('admin','lead') and active));

-- Receipt checks per PRD 6.18.7
create table if not exists public.receipt_checks (
  id uuid primary key default gen_random_uuid(),
  delivery_note_id uuid references public.delivery_notes(id) not null,
  response text not null,
  issue_type text,
  responded_at timestamptz default now()
);
alter table public.receipt_checks enable row level security;
create policy "staff_read_receipt_checks" on public.receipt_checks for select to authenticated
  using (exists (select 1 from public.profiles where id = auth.uid() and role in ('admin','lead','viewer') and active));

-- Contacts table for introducers who aren't customers yet per PRD 6.8
create table if not exists public.contacts (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  phone text,
  linked_customer_id uuid references public.customers(id),
  marketing_consent boolean default false,
  created_at timestamptz default now()
);
alter table public.contacts enable row level security;
create policy "staff_read_contacts" on public.contacts for select to authenticated
  using (exists (select 1 from public.profiles where id = auth.uid() and role in ('admin','lead','viewer') and active));
create policy "staff_write_contacts" on public.contacts for all to authenticated
  using (exists (select 1 from public.profiles where id = auth.uid() and role in ('admin','lead') and active))
  with check (exists (select 1 from public.profiles where id = auth.uid() and role in ('admin','lead') and active));

-- Consents table per PRD 6.15
create table if not exists public.consents (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid references public.customers(id) not null,
  type text not null,
  text_version text,
  granted_at timestamptz default now(),
  withdrawn_at timestamptz,
  channel text,
  phone text
);
alter table public.consents enable row level security;
create policy "staff_read_consents" on public.consents for select to authenticated
  using (exists (select 1 from public.profiles where id = auth.uid() and role in ('admin','lead','viewer') and active));
create policy "staff_write_consents" on public.consents for insert to authenticated
  with check (exists (select 1 from public.profiles where id = auth.uid() and role in ('admin','lead') and active));

-- Suppression list per PRD 6.17
create table if not exists public.suppression_list (
  id uuid primary key default gen_random_uuid(),
  phone text,
  email text,
  channel text,
  reason text not null default 'opt-out',
  added_at timestamptz default now()
);
alter table public.suppression_list enable row level security;
create policy "staff_read_suppression" on public.suppression_list for select to authenticated
  using (exists (select 1 from public.profiles where id = auth.uid() and role in ('admin','lead','viewer') and active));
create policy "admin_write_suppression" on public.suppression_list for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- Seed the launch product catalogue per PRD 6.3
insert into public.products (sku, name, line, unit, pack_size, type, cost_price, sell_price, low_stock_level, active, product_line, sell_online)
values
  ('TRB-HT-001-060G-P01', 'Joint Comfort Herbal Tonic Tea', 'Herbal teas', 'pack', '1 x 60 g', 'stock', 0, 4000, 5, true, 'herbal_teas', true),
  ('TRB-HT-001-060G-P04', 'Joint Comfort Herbal Tonic Tea', 'Herbal teas', 'pack', '4 x 60 g', 'stock', 0, 16000, 2, true, 'herbal_teas', true),
  ('TRB-HT-002-060G-P01', 'Blood Sugar Balance Herbal Tonic Tea', 'Herbal teas', 'pack', '1 x 60 g', 'stock', 0, 4000, 5, true, 'herbal_teas', true),
  ('TRB-HT-002-060G-P04', 'Blood Sugar Balance Herbal Tonic Tea', 'Herbal teas', 'pack', '4 x 60 g', 'stock', 0, 16000, 2, true, 'herbal_teas', true),
  ('TRB-HT-003-060G-P01', 'Vitality Herbal Tonic Tea', 'Herbal teas', 'pack', '1 x 60 g', 'stock', 0, 4000, 5, true, 'herbal_teas', true),
  ('TRB-HT-003-060G-P04', 'Vitality Herbal Tonic Tea', 'Herbal teas', 'pack', '4 x 60 g', 'stock', 0, 16000, 2, true, 'herbal_teas', true),
  ('TRB-HT-004-060G-P01', 'Men''s Prostate Wellness Herbal Tonic Tea', 'Herbal teas', 'pack', '1 x 60 g', 'stock', 0, 4000, 5, true, 'herbal_teas', true),
  ('TRB-HT-004-060G-P04', 'Men''s Prostate Wellness Herbal Tonic Tea', 'Herbal teas', 'pack', '4 x 60 g', 'stock', 0, 16000, 2, true, 'herbal_teas', true),
  ('TRB-HT-005-060G-P01', 'Heart & Circulation Herbal Tonic Tea', 'Herbal teas', 'pack', '1 x 60 g', 'stock', 0, 4000, 5, true, 'herbal_teas', true),
  ('TRB-HT-005-060G-P04', 'Heart & Circulation Herbal Tonic Tea', 'Herbal teas', 'pack', '4 x 60 g', 'stock', 0, 16000, 2, true, 'herbal_teas', true),
  ('TRB-HT-006-060G-P01', 'Easy Breathing Herbal Tonic Tea', 'Herbal teas', 'pack', '1 x 60 g', 'stock', 0, 4000, 5, true, 'herbal_teas', true),
  ('TRB-HT-006-060G-P04', 'Easy Breathing Herbal Tonic Tea', 'Herbal teas', 'pack', '4 x 60 g', 'stock', 0, 16000, 2, true, 'herbal_teas', true),
  ('TRB-HT-007-060G-P01', 'Detox Herbal Tonic Tea', 'Herbal teas', 'pack', '1 x 60 g', 'stock', 0, 4000, 5, true, 'herbal_teas', true),
  ('TRB-HT-007-060G-P04', 'Detox Herbal Tonic Tea', 'Herbal teas', 'pack', '4 x 60 g', 'stock', 0, 16000, 2, true, 'herbal_teas', true),
  ('TRB-EO-001-060ML-P01', 'Eczema Extract Oil', 'Extracts', 'bottle', '1 bottle', 'stock', 0, 960, 5, true, 'extracts', true)
on conflict (sku) do nothing;

-- Seed cost centres
insert into public.cost_centres (name, type) values
  ('General Operations', 'general'),
  ('Sales & Marketing', 'sales'),
  ('Logistics', 'logistics'),
  ('Health & Wellness', 'care'),
  ('Events', 'events')
on conflict do nothing;
