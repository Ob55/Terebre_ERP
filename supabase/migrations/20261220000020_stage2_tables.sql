-- Stage 2: Money Core Enhancements
-- R10: Customer accounts expansion (source, introducer)
-- R11: Product catalogue expansion (product lines, SKU, cost price, margin, member discount)
-- R12: Formulation requests
-- R13: Appointments
-- R14: Batch tracking on goods received
-- R15: QC checks on arrival

-- R10: Expand customers
alter table public.customers add column if not exists source text;
alter table public.customers add column if not exists source_other text;
alter table public.customers add column if not exists introducer_id uuid references public.customers(id);
alter table public.customers add column if not exists introducer_type text check (introducer_type in ('customer','agent','staff'));
alter table public.customers add column if not exists introducer_staff_id uuid references public.profiles(id);
alter table public.customers add column if not exists membership_tier text default 'standard' check (membership_tier in ('standard','silver','gold','platinum'));
alter table public.customers add column if not exists member_discount numeric(5,2) default 0;
alter table public.customers add column if not exists date_of_birth date;
alter table public.customers add column if not exists gender text check (gender in ('male','female','other','prefer_not_to_say'));
alter table public.customers add column if not exists notes text;

-- R11: Expand products
alter table public.products add column if not exists product_line text check (product_line in ('herbal_teas','extracts','ointments','cashew','flours','supplements','other'));
alter table public.products add column if not exists cost_price numeric(12,2) default 0;
alter table public.products add column if not exists gross_margin numeric(5,2) generated always as (
  case when cost_price > 0 then round(((sell_price - cost_price) / sell_price) * 100, 2) else 0 end
) stored;
alter table public.products add column if not exists sell_online boolean default false;
alter table public.products add column if not exists min_order_qty numeric(12,3) default 1;
alter table public.products add column if not exists member_discount_pct numeric(5,2) default 0;
alter table public.products add column if not exists below_cost_block boolean default true;

-- R12: Formulation requests
create table if not exists public.formulation_requests (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  request_no text not null unique default public.next_doc_no('formulation_request'),
  customer_id uuid not null references public.customers(id),
  requested_by uuid references public.profiles(id),
  status text not null default 'pending'
    check (status in ('pending','under_review','proposal_sent','accepted','declined','cancelled')),
  description text not null,
  current_medicines text,
  health_conditions text,
  allergies text,
  photo_urls text[] default '{}',
  consent_given boolean default false,
  consent_at timestamptz,
  proposal_text text,
  proposed_at timestamptz,
  proposed_by uuid references public.profiles(id),
  quote_id uuid references public.quotations(id),
  notes text
);

insert into public.doc_kinds (kind, prefix, per_year, pad) values
  ('formulation_request', 'FR', true, 4)
on conflict (kind) do nothing;

-- R13: Appointments
create table if not exists public.appointments (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  appointment_no text not null unique default public.next_doc_no('appointment'),
  customer_id uuid not null references public.customers(id),
  booked_by uuid references public.profiles(id),
  practitioner text not null default 'Dr Githae',
  mode text not null default 'in_person_nyeri'
    check (mode in ('in_person_nyeri','in_person_nairobi','phone','video')),
  scheduled_at timestamptz not null,
  duration_min int not null default 30,
  status text not null default 'booked'
    check (status in ('booked','confirmed','in_progress','completed','cancelled','no_show')),
  reminder_sent boolean default false,
  outcome_notes text,
  follow_up_date date,
  formulation_request_id uuid references public.formulation_requests(id),
  quote_id uuid references public.quotations(id),
  so_id uuid references public.sales_orders(id),
  notes text
);

insert into public.doc_kinds (kind, prefix, per_year, pad) values
  ('appointment', 'APT', true, 4)
on conflict (kind) do nothing;

-- R14: Batch tracking
create table if not exists public.batches (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  batch_no text not null unique,
  product_id uuid not null references public.products(id),
  production_date date,
  expiry_date date,
  supplier_id uuid references public.suppliers(id),
  grn_id uuid references public.goods_received(id),
  qty_received numeric(12,3) not null default 0,
  qty_remaining numeric(12,3) not null default 0,
  status text not null default 'active' check (status in ('active','quarantine','expired','recalled','depleted')),
  notes text
);

alter table public.stock_movements add column if not exists batch_id uuid references public.batches(id);
alter table public.stock_movements add column if not exists batch_no text;

-- R15: QC checks
create table if not exists public.qc_checks (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  grn_id uuid not null references public.goods_received(id),
  grn_line_id uuid,
  product_id uuid references public.products(id),
  batch_id uuid references public.batches(id),
  checked_by uuid references public.profiles(id),
  result text not null default 'pending' check (result in ('pending','pass','fail','conditional')),
  checklist jsonb default '[]',
  photo_urls text[] default '{}',
  failure_reason text,
  notes text
);

-- Indexes
create index if not exists idx_formulation_requests_customer on public.formulation_requests(customer_id);
create index if not exists idx_formulation_requests_status on public.formulation_requests(status);
create index if not exists idx_appointments_customer on public.appointments(customer_id);
create index if not exists idx_appointments_scheduled on public.appointments(scheduled_at);
create index if not exists idx_appointments_status on public.appointments(status);
create index if not exists idx_batches_product on public.batches(product_id);
create index if not exists idx_batches_expiry on public.batches(expiry_date);
create index if not exists idx_qc_checks_grn on public.qc_checks(grn_id);
create index if not exists idx_qc_checks_batch on public.qc_checks(batch_id);

-- RLS
alter table public.formulation_requests enable row level security;
alter table public.appointments enable row level security;
alter table public.batches enable row level security;
alter table public.qc_checks enable row level security;

create policy staff_select on public.formulation_requests for select to authenticated
  using (exists (select 1 from public.profiles where id = auth.uid() and role in ('admin','lead','viewer') and active));
create policy staff_insert on public.formulation_requests for insert to authenticated
  with check (exists (select 1 from public.profiles where id = auth.uid() and role in ('admin','lead') and active));
create policy staff_update on public.formulation_requests for update to authenticated
  using (exists (select 1 from public.profiles where id = auth.uid() and role in ('admin','lead') and active));
create policy admin_delete on public.formulation_requests for delete to authenticated
  using (exists (select 1 from public.profiles where id = auth.uid() and role = 'admin' and active));

create policy staff_select on public.appointments for select to authenticated
  using (exists (select 1 from public.profiles where id = auth.uid() and role in ('admin','lead','viewer') and active));
create policy staff_insert on public.appointments for insert to authenticated
  with check (exists (select 1 from public.profiles where id = auth.uid() and role in ('admin','lead') and active));
create policy staff_update on public.appointments for update to authenticated
  using (exists (select 1 from public.profiles where id = auth.uid() and role in ('admin','lead') and active));
create policy admin_delete on public.appointments for delete to authenticated
  using (exists (select 1 from public.profiles where id = auth.uid() and role = 'admin' and active));

create policy staff_select on public.batches for select to authenticated
  using (exists (select 1 from public.profiles where id = auth.uid() and role in ('admin','lead','viewer') and active));
create policy staff_insert on public.batches for insert to authenticated
  with check (exists (select 1 from public.profiles where id = auth.uid() and role in ('admin','lead') and active));
create policy staff_update on public.batches for update to authenticated
  using (exists (select 1 from public.profiles where id = auth.uid() and role in ('admin','lead') and active));
create policy admin_delete on public.batches for delete to authenticated
  using (exists (select 1 from public.profiles where id = auth.uid() and role = 'admin' and active));

create policy staff_select on public.qc_checks for select to authenticated
  using (exists (select 1 from public.profiles where id = auth.uid() and role in ('admin','lead','viewer') and active));
create policy staff_insert on public.qc_checks for insert to authenticated
  with check (exists (select 1 from public.profiles where id = auth.uid() and role in ('admin','lead') and active));
create policy staff_update on public.qc_checks for update to authenticated
  using (exists (select 1 from public.profiles where id = auth.uid() and role in ('admin','lead') and active));
create policy admin_delete on public.qc_checks for delete to authenticated
  using (exists (select 1 from public.profiles where id = auth.uid() and role = 'admin' and active));

grant select, insert, update, delete on public.formulation_requests to authenticated;
grant select, insert, update, delete on public.appointments to authenticated;
grant select, insert, update, delete on public.batches to authenticated;
grant select, insert, update, delete on public.qc_checks to authenticated;
grant all on public.formulation_requests to service_role;
grant all on public.appointments to service_role;
grant all on public.batches to service_role;
grant all on public.qc_checks to service_role;
