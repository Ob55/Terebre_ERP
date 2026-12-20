-- Stage 7: Long-Term Assets
-- R41: Formula library and licensing
-- R42: Royalty statements
-- R43: Farm-to-cup sourcing
-- R44: Outcomes registry
-- R45: Courses
-- R46: Employer reports
-- R47: Verified reviews

-- R41: Formula library
create table if not exists public.formulas (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  name text not null,
  code text not null unique,
  description text,
  ingredients jsonb default '[]',
  preparation_method text,
  licence_holder text default 'Dr Githae',
  licence_terms text,
  royalty_rate numeric(5,2) default 0,
  restricted boolean default true,
  status text default 'active' check (status in ('active','archived','pending_approval')),
  notes text
);

-- R42: Royalty tracking
create table if not exists public.royalty_statements (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  statement_no text not null unique default public.next_doc_no('royalty_statement'),
  formula_id uuid references public.formulas(id),
  period_quarter int not null check (period_quarter between 1 and 4),
  period_year int not null,
  net_paid_sales numeric(12,2) not null default 0,
  royalty_rate numeric(5,2) not null,
  royalty_amount numeric(12,2) not null default 0,
  status text not null default 'draft' check (status in ('draft','issued','paid')),
  paid_at timestamptz,
  notes text,
  unique (formula_id, period_quarter, period_year)
);

insert into public.doc_kinds (kind, prefix, per_year, pad) values
  ('royalty_statement', 'ROY', true, 4)
on conflict (kind) do nothing;

-- R43: Farm-to-cup sourcing
create table if not exists public.herb_lots (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  lot_no text not null unique,
  herb_name text not null,
  farm_name text,
  farm_location text,
  plot_reference text,
  harvest_date date,
  dried_date date,
  qty_kg numeric(10,2),
  batch_id uuid references public.batches(id),
  supplier_id uuid references public.suppliers(id),
  organic_certified boolean default false,
  certificate_url text,
  qr_code text,
  notes text
);

-- R44: Outcomes registry
create table if not exists public.outcome_studies (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  title text not null,
  description text,
  ethics_approval text,
  ethics_approval_date date,
  principal_investigator text,
  status text default 'planning' check (status in ('planning','recruiting','active','completed','published')),
  start_date date,
  end_date date,
  notes text
);

create table if not exists public.outcome_records (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  study_id uuid not null references public.outcome_studies(id),
  participant_hash text not null,
  product_id uuid references public.products(id),
  formula_id uuid references public.formulas(id),
  baseline_data jsonb,
  outcome_data jsonb,
  follow_up_weeks int,
  consent_verified boolean default false,
  anonymised boolean default true
);

-- R45: Courses
create table if not exists public.courses (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  title text not null,
  description text,
  price numeric(12,2) not null default 0,
  duration_weeks int default 4,
  status text default 'draft' check (status in ('draft','published','archived')),
  cover_image_url text,
  active boolean default true
);

create table if not exists public.course_lessons (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses(id) on delete cascade,
  week_number int not null,
  title text not null,
  content text not null,
  video_url text,
  sort_order int default 0
);

create table if not exists public.course_enrollments (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  customer_id uuid not null references public.customers(id),
  course_id uuid not null references public.courses(id),
  status text default 'enrolled' check (status in ('enrolled','in_progress','completed','dropped')),
  progress_pct int default 0,
  completed_at timestamptz,
  certificate_url text,
  unique (customer_id, course_id)
);

create table if not exists public.course_progress (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  enrollment_id uuid not null references public.course_enrollments(id) on delete cascade,
  lesson_id uuid not null references public.course_lessons(id),
  completed boolean default false,
  completed_at timestamptz,
  unique (enrollment_id, lesson_id)
);

-- R46: Employer reports
create table if not exists public.employer_contracts (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  employer_name text not null,
  contact_name text,
  contact_email text,
  contact_phone text,
  min_group_size int not null default 10,
  tier_id uuid references public.membership_tiers(id),
  start_date date not null,
  end_date date,
  status text default 'active' check (status in ('active','expired','cancelled')),
  notes text
);

create table if not exists public.employer_reports (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  contract_id uuid not null references public.employer_contracts(id),
  report_period text not null,
  total_members int not null,
  active_members int not null,
  avg_wellness_score numeric(4,1),
  engagement_rate numeric(5,2),
  report_data jsonb default '{}',
  status text default 'draft' check (status in ('draft','issued')),
  issued_at timestamptz
);

-- R47: Verified reviews
create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  customer_id uuid not null references public.customers(id),
  product_id uuid not null references public.products(id),
  so_id uuid references public.sales_orders(id),
  rating int not null check (rating between 1 and 5),
  title text,
  content text,
  verified_purchase boolean default false,
  status text default 'pending' check (status in ('pending','approved','rejected','flagged')),
  moderated_by uuid references public.profiles(id),
  moderated_at timestamptz,
  display_on_portal boolean default false
);

-- Indexes
create index if not exists idx_formulas_code on public.formulas(code);
create index if not exists idx_royalty_statements_formula on public.royalty_statements(formula_id);
create index if not exists idx_herb_lots_batch on public.herb_lots(batch_id);
create index if not exists idx_herb_lots_supplier on public.herb_lots(supplier_id);
create index if not exists idx_outcome_records_study on public.outcome_records(study_id);
create index if not exists idx_course_enrollments_customer on public.course_enrollments(customer_id);
create index if not exists idx_course_progress_enrollment on public.course_progress(enrollment_id);
create index if not exists idx_employer_reports_contract on public.employer_reports(contract_id);
create index if not exists idx_reviews_product on public.reviews(product_id);
create index if not exists idx_reviews_customer on public.reviews(customer_id);
create index if not exists idx_reviews_status on public.reviews(status);

-- RLS
do $$
declare
  tbl text;
begin
  for tbl in select unnest(array[
    'formulas','royalty_statements','herb_lots','outcome_studies','outcome_records',
    'courses','course_lessons','course_enrollments','course_progress',
    'employer_contracts','employer_reports','reviews'
  ]) loop
    execute format('alter table public.%I enable row level security', tbl);
    execute format('create policy staff_select on public.%I for select to authenticated using (exists (select 1 from public.profiles where id = auth.uid() and role in (''admin'',''lead'',''viewer'') and active))', tbl);
    execute format('create policy staff_insert on public.%I for insert to authenticated with check (exists (select 1 from public.profiles where id = auth.uid() and role in (''admin'',''lead'') and active))', tbl);
    execute format('create policy staff_update on public.%I for update to authenticated using (exists (select 1 from public.profiles where id = auth.uid() and role in (''admin'',''lead'') and active))', tbl);
    execute format('create policy admin_delete on public.%I for delete to authenticated using (exists (select 1 from public.profiles where id = auth.uid() and role = ''admin'' and active))', tbl);
    execute format('grant select, insert, update, delete on public.%I to authenticated', tbl);
    execute format('grant all on public.%I to service_role', tbl);
  end loop;
end $$;
