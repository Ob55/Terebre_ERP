-- Campaigns and automations for customer messaging (PRD 6.17)

-- Automations: rules that trigger messages automatically
create table if not exists public.automations (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  name text not null,
  trigger text not null unique,
  description text,
  template_id uuid references public.message_templates(id),
  kind text not null default 'service' check (kind in ('service','marketing')),
  delay_days int not null default 0,
  active boolean default false,
  last_run_at timestamptz,
  runs_count int default 0
);

insert into public.automations (name, trigger, description, kind, delay_days) values
  ('Refill reminder', 'refill_due', 'Send 5 days before the customer''s reorder date', 'service', -5),
  ('How is it going?', 'post_delivery_check', 'Ask for feedback 7 days after delivery', 'service', 7),
  ('Cart abandoned', 'cart_abandoned', 'Remind about unpaid portal orders after 24 hours', 'marketing', 1),
  ('Win-back', 'no_order_60d', 'Re-engage customers with no order for 60 days', 'marketing', 60),
  ('Birthday offer', 'birthday', 'Birthday greeting with an offer', 'marketing', 0),
  ('Invoice reminder day 5', 'invoice_reminder_5', 'Reminder 5 days after invoice issued', 'service', 5),
  ('Invoice due today', 'invoice_due', 'Reminder on the invoice due date (day 7)', 'service', 7),
  ('Invoice overdue day 10', 'invoice_overdue_10', 'Final reminder 10 days after invoice issued', 'service', 10)
on conflict (trigger) do nothing;

-- Campaigns: one-off or scheduled message sends to audience segments
create table if not exists public.campaigns (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  name text not null,
  channel text not null default 'sms' check (channel in ('sms','email','whatsapp')),
  kind text not null default 'marketing' check (kind in ('service','marketing')),
  template_id uuid references public.message_templates(id),
  offer_id uuid references public.offers(id),
  audience_filter jsonb default '{}',
  audience_size int default 0,
  excluded_count int default 0,
  scheduled_at timestamptz,
  sent_at timestamptz,
  drafted_by uuid references public.profiles(id),
  approved_by uuid references public.profiles(id),
  status text not null default 'draft' check (status in ('draft','pending_approval','approved','scheduled','sending','sent','cancelled')),
  est_cost numeric(10,2) default 0,
  actual_cost numeric(10,2) default 0,
  sent_count int default 0,
  delivered_count int default 0,
  read_count int default 0,
  clicked_count int default 0,
  orders_count int default 0,
  orders_revenue numeric(12,2) default 0,
  message_body text,
  notes text
);

create index if not exists idx_campaigns_status on public.campaigns(status);
create index if not exists idx_campaigns_scheduled on public.campaigns(scheduled_at);

-- Suppression list for opt-outs
create table if not exists public.suppression_list (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  customer_id uuid references public.customers(id),
  phone text,
  email text,
  channel text not null check (channel in ('sms','email','whatsapp','all')),
  reason text not null default 'opt-out' check (reason in ('opt-out','bounced','complaint')),
  constraint suppression_customer_or_contact check (customer_id is not null or phone is not null or email is not null)
);

create index if not exists idx_suppression_customer on public.suppression_list(customer_id);
create index if not exists idx_suppression_phone on public.suppression_list(phone);

-- RLS
do $$ declare tbl text; begin
  for tbl in select unnest(array['automations','campaigns','suppression_list']) loop
    execute format('alter table public.%I enable row level security', tbl);
    execute format('create policy staff_select on public.%I for select to authenticated using (exists (select 1 from public.profiles where id = auth.uid() and role in (''admin'',''lead'',''viewer'') and active))', tbl);
    execute format('create policy staff_write on public.%I for all to authenticated using (exists (select 1 from public.profiles where id = auth.uid() and role in (''admin'',''lead'') and active))', tbl);
  end loop;
end $$;
