-- Stage 5: Finance and Control
-- R28: Expenses
-- R29: Advances and payroll
-- R30: Monthly close
-- R31: Dashboard expansion (views)
-- R32: Demand forecast

-- Staff accounts for expenses
create table if not exists public.staff_accounts (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  profile_id uuid not null references public.profiles(id) unique,
  float_balance numeric(12,2) not null default 0,
  carry_over_limit numeric(12,2) not null default 5000,
  status text not null default 'active' check (status in ('active','frozen','closed'))
);

-- R28: Expense categories
create table if not exists public.expense_categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  cost_centre text,
  budget_monthly numeric(12,2),
  requires_receipt boolean default true,
  active boolean default true
);

-- Seed default expense categories
insert into public.expense_categories (name, cost_centre, requires_receipt) values
  ('Transport', 'operations', true),
  ('Meals', 'operations', true),
  ('Office supplies', 'admin', true),
  ('Courier/delivery', 'operations', true),
  ('Phone/data', 'admin', false),
  ('Repairs', 'operations', true),
  ('Marketing', 'sales', true),
  ('Miscellaneous', 'admin', true)
on conflict (name) do nothing;

-- R28: Expenses
create table if not exists public.expenses (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  expense_no text not null unique default public.next_doc_no('expense'),
  staff_id uuid not null references public.profiles(id),
  category_id uuid references public.expense_categories(id),
  expense_date date not null default current_date,
  amount numeric(12,2) not null,
  description text not null,
  receipt_url text,
  ocr_amount numeric(12,2),
  ocr_date date,
  status text not null default 'draft' check (status in ('draft','submitted','approved','rejected','paid')),
  submitted_at timestamptz,
  approved_by uuid references public.profiles(id),
  approved_at timestamptz,
  second_approver uuid references public.profiles(id),
  second_approved_at timestamptz,
  rejection_reason text,
  paid_at timestamptz,
  notes text,
  constraint no_self_approve check (staff_id != approved_by)
);

insert into public.doc_kinds (kind, prefix, per_year, pad) values
  ('expense', 'EXP', true, 4)
on conflict (kind) do nothing;

-- R29: Advance requests
create table if not exists public.advances (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  advance_no text not null unique default public.next_doc_no('advance'),
  staff_id uuid not null references public.profiles(id),
  amount numeric(12,2) not null,
  purpose text not null,
  status text not null default 'requested' check (status in ('requested','approved','disbursed','accounted','rejected')),
  approved_by uuid references public.profiles(id),
  approved_at timestamptz,
  disbursed_at timestamptz,
  accounting_deadline date,
  accounted_at timestamptz,
  balance numeric(12,2) default 0,
  notes text
);

insert into public.doc_kinds (kind, prefix, per_year, pad) values
  ('advance', 'ADV', true, 4)
on conflict (kind) do nothing;

-- R29: Payroll
create table if not exists public.payroll_runs (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  period_month int not null,
  period_year int not null,
  status text not null default 'draft' check (status in ('draft','processing','approved','paid')),
  approved_by uuid references public.profiles(id),
  approved_at timestamptz,
  total_gross numeric(12,2) default 0,
  total_deductions numeric(12,2) default 0,
  total_net numeric(12,2) default 0,
  notes text,
  unique (period_month, period_year)
);

create table if not exists public.payslips (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  payslip_no text not null unique default public.next_doc_no('payslip'),
  payroll_id uuid not null references public.payroll_runs(id),
  staff_id uuid not null references public.profiles(id),
  gross_pay numeric(12,2) not null,
  basic_salary numeric(12,2) not null default 0,
  house_allowance numeric(12,2) default 0,
  transport_allowance numeric(12,2) default 0,
  other_allowances numeric(12,2) default 0,
  nhif numeric(12,2) default 0,
  nssf numeric(12,2) default 0,
  paye numeric(12,2) default 0,
  housing_levy numeric(12,2) default 0,
  other_deductions numeric(12,2) default 0,
  advance_deduction numeric(12,2) default 0,
  net_pay numeric(12,2) not null,
  status text not null default 'draft' check (status in ('draft','issued','paid'))
);

insert into public.doc_kinds (kind, prefix, per_year, pad) values
  ('payslip', 'PAY', true, 4)
on conflict (kind) do nothing;

-- R30: Monthly close / periods
create table if not exists public.accounting_periods (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  period_month int not null,
  period_year int not null,
  status text not null default 'open' check (status in ('open','closing','closed')),
  closed_by uuid references public.profiles(id),
  closed_at timestamptz,
  notes text,
  unique (period_month, period_year)
);

-- Reconciliation records
create table if not exists public.reconciliations (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  period_id uuid not null references public.accounting_periods(id),
  account_type text not null check (account_type in ('staff','kcb','paybill','cash')),
  account_ref text,
  expected_balance numeric(12,2) not null default 0,
  actual_balance numeric(12,2) not null default 0,
  variance numeric(12,2) generated always as (actual_balance - expected_balance) stored,
  reconciled boolean default false,
  reconciled_by uuid references public.profiles(id),
  notes text
);

-- R32: Demand forecast suggestions
create table if not exists public.demand_forecasts (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  product_id uuid not null references public.products(id),
  forecast_month int not null,
  forecast_year int not null,
  predicted_qty numeric(12,3) not null,
  confidence numeric(5,2),
  avg_monthly_sales numeric(12,3),
  suggested_po_qty numeric(12,3),
  po_id uuid references public.purchase_orders(id),
  notes text,
  unique (product_id, forecast_month, forecast_year)
);

-- Indexes
create index if not exists idx_expenses_staff on public.expenses(staff_id);
create index if not exists idx_expenses_status on public.expenses(status);
create index if not exists idx_expenses_date on public.expenses(expense_date);
create index if not exists idx_advances_staff on public.advances(staff_id);
create index if not exists idx_payslips_payroll on public.payslips(payroll_id);
create index if not exists idx_payslips_staff on public.payslips(staff_id);
create index if not exists idx_reconciliations_period on public.reconciliations(period_id);
create index if not exists idx_demand_forecasts_product on public.demand_forecasts(product_id);

-- RLS
alter table public.staff_accounts enable row level security;
alter table public.expense_categories enable row level security;
alter table public.expenses enable row level security;
alter table public.advances enable row level security;
alter table public.payroll_runs enable row level security;
alter table public.payslips enable row level security;
alter table public.accounting_periods enable row level security;
alter table public.reconciliations enable row level security;
alter table public.demand_forecasts enable row level security;

do $$
declare
  tbl text;
begin
  for tbl in select unnest(array[
    'staff_accounts','expense_categories','expenses','advances',
    'payroll_runs','payslips','accounting_periods','reconciliations','demand_forecasts'
  ]) loop
    execute format('create policy staff_select on public.%I for select to authenticated using (exists (select 1 from public.profiles where id = auth.uid() and role in (''admin'',''lead'',''viewer'') and active))', tbl);
    execute format('create policy staff_insert on public.%I for insert to authenticated with check (exists (select 1 from public.profiles where id = auth.uid() and role in (''admin'',''lead'') and active))', tbl);
    execute format('create policy staff_update on public.%I for update to authenticated using (exists (select 1 from public.profiles where id = auth.uid() and role in (''admin'',''lead'') and active))', tbl);
    execute format('create policy admin_delete on public.%I for delete to authenticated using (exists (select 1 from public.profiles where id = auth.uid() and role = ''admin'' and active))', tbl);
    execute format('grant select, insert, update, delete on public.%I to authenticated', tbl);
    execute format('grant all on public.%I to service_role', tbl);
  end loop;
end $$;
