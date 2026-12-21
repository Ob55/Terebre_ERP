-- 6.18.8 QC passed flag on goods_received (if not exists)
alter table public.goods_received add column if not exists qc_passed boolean;

-- 6.18.8 Supplier scorecard view
create or replace view public.v_supplier_scorecard with (security_invoker = true) as
select
  s.id as supplier_id,
  s.name,
  count(distinct po.id) as total_pos,
  count(distinct gr.id) as total_grns,
  count(distinct si.id) as total_invoices,
  count(distinct case when gr.qc_passed = true then gr.id end) as qc_passed,
  count(distinct case when gr.qc_passed = false then gr.id end) as qc_failed,
  case when count(distinct gr.id) > 0
    then round(count(distinct case when gr.qc_passed = true then gr.id end)::numeric / count(distinct gr.id) * 100, 1)
    else null end as qc_pass_rate,
  count(distinct case when si.status = 'disputed' then si.id end) as disputes,
  avg(extract(epoch from (gr.created_at - po.created_at)) / 86400)::int as avg_lead_days
from public.suppliers s
left join public.purchase_orders po on po.supplier_id = s.id
left join public.goods_received gr on gr.po_id = po.id
left join public.supplier_invoices si on si.supplier_id = s.id
group by s.id, s.name;

-- 6.18.10 Formula royalties
create table if not exists public.royalty_statements (
  id uuid primary key default gen_random_uuid(),
  period_start date not null,
  period_end date not null,
  total_sales numeric(12,2) not null default 0,
  royalty_rate numeric(5,4) not null default 0.05,
  royalty_amount numeric(12,2) not null default 0,
  status text not null default 'draft' check (status in ('draft','approved','paid')),
  notes text,
  created_at timestamptz not null default now()
);

alter table public.royalty_statements enable row level security;
do $$ begin
  if not exists (select 1 from pg_policies where policyname = 'admin_royalties' and tablename = 'royalty_statements') then
    create policy "admin_royalties" on public.royalty_statements for all to authenticated
      using (public.is_staff());
  end if;
end $$;

-- 6.18.12 Outcomes export log
create table if not exists public.outcomes_exports (
  id uuid primary key default gen_random_uuid(),
  study_name text not null,
  partner text,
  ethics_ref text,
  record_count int not null default 0,
  exported_by uuid references auth.users(id) default auth.uid(),
  exported_at timestamptz not null default now()
);

alter table public.outcomes_exports enable row level security;
do $$ begin
  if not exists (select 1 from pg_policies where policyname = 'admin_exports' and tablename = 'outcomes_exports') then
    create policy "admin_exports" on public.outcomes_exports for all to authenticated
      using (public.is_staff());
  end if;
end $$;

-- 6.19.10 Subscription late credit amount in settings
alter table public.settings add column if not exists late_sub_credit numeric(12,2) not null default 500;

-- 6.19.10 Subscription credit log
create table if not exists public.subscription_credits (
  id uuid primary key default gen_random_uuid(),
  subscription_id uuid not null references public.subscriptions(id),
  customer_id uuid not null references public.customers(id),
  amount numeric(12,2) not null,
  reason text not null default 'Late shipment',
  created_at timestamptz not null default now()
);

alter table public.subscription_credits enable row level security;
do $$ begin
  if not exists (select 1 from pg_policies where policyname = 'staff_sub_credits' and tablename = 'subscription_credits') then
    create policy "staff_sub_credits" on public.subscription_credits for all to authenticated
      using (public.is_staff());
  end if;
end $$;
