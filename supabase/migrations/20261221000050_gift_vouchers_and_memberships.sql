-- 6.18.16 Gift vouchers
create table if not exists public.gift_vouchers (
  id uuid primary key default gen_random_uuid(),
  code text not null unique default upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8)),
  original_value numeric(12,2) not null check (original_value > 0),
  balance numeric(12,2) not null check (balance >= 0),
  currency text not null default 'KES',
  buyer_customer_id uuid references public.customers(id),
  buyer_name text,
  recipient_name text,
  recipient_email text,
  recipient_phone text,
  message text,
  invoice_id uuid references public.invoices(id),
  status text not null default 'active' check (status in ('active','redeemed','expired','cancelled')),
  expires_at timestamptz not null default (now() + interval '12 months'),
  redeemed_at timestamptz,
  redeemed_by uuid references public.customers(id),
  corporate_order_id uuid,
  created_by uuid references auth.users(id) default auth.uid(),
  created_at timestamptz not null default now()
);

alter table public.gift_vouchers enable row level security;
do $$ begin
  if not exists (select 1 from pg_policies where policyname = 'staff_vouchers' and tablename = 'gift_vouchers') then
    create policy "staff_vouchers" on public.gift_vouchers for all to authenticated
      using (public.is_staff());
  end if;
end $$;

-- Corporate voucher orders
create table if not exists public.corporate_voucher_orders (
  id uuid primary key default gen_random_uuid(),
  company_name text not null,
  contact_name text,
  contact_email text,
  contact_phone text,
  quantity int not null check (quantity > 0),
  voucher_value numeric(12,2) not null,
  total_amount numeric(12,2) not null,
  invoice_id uuid references public.invoices(id),
  status text not null default 'pending' check (status in ('pending','issued','cancelled')),
  created_by uuid references auth.users(id) default auth.uid(),
  created_at timestamptz not null default now()
);

alter table public.corporate_voucher_orders enable row level security;
do $$ begin
  if not exists (select 1 from pg_policies where policyname = 'staff_corp_vouchers' and tablename = 'corporate_voucher_orders') then
    create policy "staff_corp_vouchers" on public.corporate_voucher_orders for all to authenticated
      using (public.is_staff());
  end if;
end $$;

-- 6.19.6 Membership tiers
create table if not exists public.membership_tiers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  price numeric(12,2) not null,
  term_months int not null default 12,
  lab_panels_included int not null default 0,
  consultations_included int not null default 0,
  member_discount_pct numeric(5,2) not null default 0,
  coach_access boolean not null default false,
  features jsonb not null default '[]'::jsonb,
  active boolean not null default true,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);

-- membership_tiers already exists from 20261220000060 with an older shape: add the new columns.
alter table public.membership_tiers
  add column if not exists description text,
  add column if not exists price numeric(12,2) not null default 0,
  add column if not exists term_months int not null default 12,
  add column if not exists lab_panels_included int not null default 0,
  add column if not exists consultations_included int not null default 0,
  add column if not exists member_discount_pct numeric(5,2) not null default 0,
  add column if not exists coach_access boolean not null default false,
  add column if not exists features jsonb not null default '[]'::jsonb;

alter table public.membership_tiers enable row level security;
do $$ begin
  if not exists (select 1 from pg_policies where policyname = 'read_tiers' and tablename = 'membership_tiers') then
    create policy "read_tiers" on public.membership_tiers for select to authenticated using (true);
  end if;
  if not exists (select 1 from pg_policies where policyname = 'admin_tiers' and tablename = 'membership_tiers') then
    create policy "admin_tiers" on public.membership_tiers for all to authenticated
      using (public.is_staff()) with check (public.is_staff());
  end if;
end $$;

-- Customer memberships
create table if not exists public.memberships (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customers(id),
  tier_id uuid not null references public.membership_tiers(id),
  start_date date not null default current_date,
  end_date date not null,
  status text not null default 'active' check (status in ('active','expired','cancelled','paused')),
  lab_panels_used int not null default 0,
  consultations_used int not null default 0,
  invoice_id uuid references public.invoices(id),
  auto_renew boolean not null default true,
  cancelled_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.memberships enable row level security;
do $$ begin
  if not exists (select 1 from pg_policies where policyname = 'staff_memberships' and tablename = 'memberships') then
    create policy "staff_memberships" on public.memberships for all to authenticated
      using (public.is_staff());
  end if;
end $$;

-- 6.19.6 Household accounts
alter table public.customers add column if not exists household_payer boolean not null default false;

-- 6.19.5 Partner labs
create table if not exists public.partner_labs (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  location text,
  phone text,
  email text,
  home_collection boolean not null default false,
  panels_offered text[] not null default '{}',
  active boolean not null default true,
  created_at timestamptz not null default now()
);

alter table public.partner_labs enable row level security;
do $$ begin
  if not exists (select 1 from pg_policies where policyname = 'read_labs' and tablename = 'partner_labs') then
    create policy "read_labs" on public.partner_labs for select to authenticated using (true);
  end if;
  if not exists (select 1 from pg_policies where policyname = 'admin_labs' and tablename = 'partner_labs') then
    create policy "admin_labs" on public.partner_labs for all to authenticated
      using (public.is_staff()) with check (public.is_staff());
  end if;
end $$;

-- Lab bookings
create table if not exists public.lab_bookings (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customers(id),
  lab_id uuid references public.partner_labs(id),
  panel_name text not null,
  booking_type text not null default 'visit' check (booking_type in ('visit','home_collection')),
  booking_date date,
  booking_time text,
  status text not null default 'pending' check (status in ('pending','confirmed','completed','cancelled')),
  membership_id uuid references public.memberships(id),
  notes text,
  created_at timestamptz not null default now()
);

alter table public.lab_bookings enable row level security;
do $$ begin
  if not exists (select 1 from pg_policies where policyname = 'staff_lab_bookings' and tablename = 'lab_bookings') then
    create policy "staff_lab_bookings" on public.lab_bookings for all to authenticated
      using (public.is_staff());
  end if;
end $$;

-- 6.19.8 Lesson progress (tracking which lessons each customer has completed)
create table if not exists public.lesson_progress (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customers(id),
  lesson_id uuid not null references public.lessons(id),
  completed_at timestamptz not null default now(),
  unique(customer_id, lesson_id)
);

alter table public.lesson_progress enable row level security;
do $$ begin
  if not exists (select 1 from pg_policies where policyname = 'staff_lesson_progress' and tablename = 'lesson_progress') then
    create policy "staff_lesson_progress" on public.lesson_progress for all to authenticated
      using (public.is_staff());
  end if;
end $$;

-- 6.19.9 Free consultation bookings
alter table public.appointments add column if not exists is_free_intro boolean not null default false;
alter table public.appointments add column if not exists converted_to_sale boolean not null default false;
alter table public.appointments add column if not exists recommended_next text;

-- Seed: starter membership tier
insert into public.membership_tiers (name, description, price, term_months, lab_panels_included, consultations_included, member_discount_pct, coach_access, sort_order)
values ('Starter Kit', 'Your personalised formula with a full wellness assessment', 15000, 12, 1, 2, 10, false, 1)
on conflict do nothing;

-- Voucher redemption view
create or replace view public.v_voucher_summary with (security_invoker = true) as
select
  count(*) filter (where status = 'active') as active_vouchers,
  coalesce(sum(balance) filter (where status = 'active'), 0) as active_balance,
  count(*) filter (where status = 'redeemed') as redeemed_vouchers,
  coalesce(sum(original_value) filter (where status = 'redeemed'), 0) as redeemed_value,
  count(*) filter (where expires_at < now() and status = 'active') as expiring_soon
from public.gift_vouchers;
