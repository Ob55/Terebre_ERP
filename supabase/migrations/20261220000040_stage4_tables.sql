-- Stage 4: Portal and Growth
-- R21: Agents and stockists
-- R22: Referrals
-- R23: Subscriptions
-- R24: Wholesale accounts
-- R25: Offers and vouchers

-- R21: Agents
create table if not exists public.agents (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  full_name text not null,
  phone text not null,
  email text,
  agent_code text not null unique,
  territory text,
  commission_rate numeric(5,2) not null default 10,
  commission_type text not null default 'percentage' check (commission_type in ('percentage','fixed')),
  status text not null default 'active' check (status in ('active','inactive','suspended')),
  consignment_limit numeric(12,2) default 0,
  profile_id uuid references public.profiles(id),
  notes text
);

-- Agent sales attribution
alter table public.sales_orders add column if not exists agent_id uuid references public.agents(id);
alter table public.sales_orders add column if not exists agent_code text;

-- Commission tracking
create table if not exists public.commissions (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  agent_id uuid not null references public.agents(id),
  so_id uuid not null references public.sales_orders(id),
  invoice_id uuid references public.invoices(id),
  sale_amount numeric(12,2) not null,
  commission_rate numeric(5,2) not null,
  commission_amount numeric(12,2) not null,
  status text not null default 'pending' check (status in ('pending','approved','paid')),
  paid_at timestamptz,
  period_start date,
  period_end date
);

-- Commission statements
create table if not exists public.commission_statements (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  statement_no text not null unique default public.next_doc_no('commission_statement'),
  agent_id uuid not null references public.agents(id),
  period_start date not null,
  period_end date not null,
  total_sales numeric(12,2) not null default 0,
  total_commission numeric(12,2) not null default 0,
  status text not null default 'draft' check (status in ('draft','issued','paid'))
);

insert into public.doc_kinds (kind, prefix, per_year, pad) values
  ('commission_statement', 'CS', true, 4)
on conflict (kind) do nothing;

-- R22: Referrals
create table if not exists public.referral_codes (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  customer_id uuid not null references public.customers(id),
  code text not null unique,
  reward_type text not null default 'credit' check (reward_type in ('credit','discount','points')),
  reward_value numeric(12,2) not null default 500,
  uses int not null default 0,
  max_uses int,
  active boolean default true
);

create table if not exists public.referrals (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  referrer_id uuid not null references public.customers(id),
  referred_id uuid not null references public.customers(id),
  code_id uuid not null references public.referral_codes(id),
  first_order_id uuid references public.sales_orders(id),
  reward_credited boolean default false,
  reward_amount numeric(12,2),
  constraint no_self_referral check (referrer_id != referred_id)
);

-- Customer credit balance for referral rewards
alter table public.customers add column if not exists credit_balance numeric(12,2) default 0;
alter table public.customers add column if not exists referral_code text;

-- R23: Subscriptions
create table if not exists public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  customer_id uuid not null references public.customers(id),
  product_id uuid not null references public.products(id),
  qty numeric(12,3) not null default 1,
  interval_days int not null default 30,
  next_due date not null,
  status text not null default 'active' check (status in ('active','paused','cancelled')),
  last_order_id uuid references public.sales_orders(id),
  last_invoice_id uuid references public.invoices(id),
  paused_at timestamptz,
  cancelled_at timestamptz,
  notes text
);

-- R24: Wholesale accounts
create table if not exists public.wholesale_accounts (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  customer_id uuid not null references public.customers(id) unique,
  business_name text not null,
  business_reg text,
  kra_pin text,
  price_tier text not null default 'wholesale' check (price_tier in ('wholesale','distributor','premium')),
  credit_limit numeric(12,2) not null default 0,
  credit_used numeric(12,2) not null default 0,
  credit_terms_days int not null default 14,
  moq_override boolean default false,
  status text not null default 'active' check (status in ('active','on_hold','suspended','closed')),
  on_hold_reason text,
  notes text
);

-- R25: Offers and vouchers
create table if not exists public.offers (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  code text not null unique,
  name text not null,
  type text not null default 'percent' check (type in ('percent','amount')),
  value numeric(12,2) not null,
  min_order numeric(12,2) default 0,
  max_discount numeric(12,2),
  audience text default 'all' check (audience in ('all','new','returning','wholesale','agent','member')),
  usage_limit int,
  used_count int default 0,
  starts_at timestamptz,
  ends_at timestamptz,
  active boolean default true,
  product_ids uuid[] default '{}',
  notes text
);

create table if not exists public.vouchers (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  code text not null unique,
  initial_value numeric(12,2) not null,
  balance numeric(12,2) not null,
  purchased_by uuid references public.customers(id),
  redeemed_by uuid references public.customers(id),
  status text not null default 'active' check (status in ('active','redeemed','expired','cancelled')),
  expires_at timestamptz,
  notes text
);

-- Link offers to sales orders
alter table public.sales_orders add column if not exists offer_id uuid references public.offers(id);
alter table public.sales_orders add column if not exists voucher_id uuid references public.vouchers(id);
alter table public.sales_orders add column if not exists discount_code text;

-- Indexes
create index if not exists idx_agents_code on public.agents(agent_code);
create index if not exists idx_agents_status on public.agents(status);
create index if not exists idx_commissions_agent on public.commissions(agent_id);
create index if not exists idx_commissions_status on public.commissions(status);
create index if not exists idx_referral_codes_customer on public.referral_codes(customer_id);
create index if not exists idx_referrals_referrer on public.referrals(referrer_id);
create index if not exists idx_subscriptions_customer on public.subscriptions(customer_id);
create index if not exists idx_subscriptions_next_due on public.subscriptions(next_due);
create index if not exists idx_wholesale_customer on public.wholesale_accounts(customer_id);
create index if not exists idx_offers_code on public.offers(code);
create index if not exists idx_vouchers_code on public.vouchers(code);

-- RLS for all tables
alter table public.agents enable row level security;
alter table public.commissions enable row level security;
alter table public.commission_statements enable row level security;
alter table public.referral_codes enable row level security;
alter table public.referrals enable row level security;
alter table public.subscriptions enable row level security;
alter table public.wholesale_accounts enable row level security;
alter table public.offers enable row level security;
alter table public.vouchers enable row level security;

-- Standard staff policies for all stage 4 tables
do $$
declare
  tbl text;
begin
  for tbl in select unnest(array[
    'agents','commissions','commission_statements','referral_codes','referrals',
    'subscriptions','wholesale_accounts','offers','vouchers'
  ]) loop
    execute format('create policy staff_select on public.%I for select to authenticated using (exists (select 1 from public.profiles where id = auth.uid() and role in (''admin'',''lead'',''viewer'') and active))', tbl);
    execute format('create policy staff_insert on public.%I for insert to authenticated with check (exists (select 1 from public.profiles where id = auth.uid() and role in (''admin'',''lead'') and active))', tbl);
    execute format('create policy staff_update on public.%I for update to authenticated using (exists (select 1 from public.profiles where id = auth.uid() and role in (''admin'',''lead'') and active))', tbl);
    execute format('create policy admin_delete on public.%I for delete to authenticated using (exists (select 1 from public.profiles where id = auth.uid() and role = ''admin'' and active))', tbl);
    execute format('grant select, insert, update, delete on public.%I to authenticated', tbl);
    execute format('grant all on public.%I to service_role', tbl);
  end loop;
end $$;
