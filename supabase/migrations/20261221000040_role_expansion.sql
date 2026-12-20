-- Expand profile roles to include agent, finance, rider, care per PRD
-- The profiles.role column is text, so no enum change needed.
-- But we need to update RLS policies that hard-code role lists.

-- Update the is_staff helper to include new roles
create or replace function public.is_staff()
returns boolean language sql stable security definer as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and active
      and role in ('admin', 'lead', 'viewer', 'finance', 'care')
  );
$$;

-- Add user_id to agents and riders tables for role-based access
alter table public.agents add column if not exists user_id uuid references auth.users(id);
alter table public.riders add column if not exists user_id uuid references auth.users(id);

-- Agent-specific RLS: agents can see their own sales and commissions
do $$ begin
  if not exists (select 1 from pg_policies where policyname = 'agent_own_orders' and tablename = 'sales_orders') then
    create policy "agent_own_orders" on public.sales_orders for select to authenticated
      using (
        agent_id in (select id from public.agents where user_id = auth.uid())
        or exists (select 1 from public.profiles where id = auth.uid() and role in ('admin','lead','viewer','finance') and active)
      );
  end if;
end $$;

-- Rider-specific RLS: riders can see their assigned deliveries
do $$ begin
  if not exists (select 1 from pg_policies where policyname = 'rider_own_deliveries' and tablename = 'delivery_notes') then
    create policy "rider_own_deliveries" on public.delivery_notes for select to authenticated
      using (
        rider_id in (select id from public.riders where user_id = auth.uid())
        or exists (select 1 from public.profiles where id = auth.uid() and role in ('admin','lead','viewer','finance','care') and active)
      );
  end if;
end $$;

-- Agent dashboard view
create or replace view public.v_agent_dashboard with (security_invoker = true) as
select
  a.id as agent_id,
  a.full_name as agent_name,
  a.commission_rate,
  count(distinct so.id) filter (where so.txn_date >= current_date - interval '30 days') as orders_30d,
  count(distinct so.id) filter (where so.status = 'open') as pending_orders
from public.agents a
left join public.sales_orders so on so.agent_id = a.id
group by a.id, a.full_name, a.commission_rate;

-- Rider dashboard view
create or replace view public.v_rider_dashboard with (security_invoker = true) as
select
  r.id as rider_id,
  r.full_name as rider_name,
  count(dn.id) filter (where dn.status = 'dispatched') as dispatched,
  count(dn.id) filter (where dn.status = 'delivered' and dn.received_at::date = current_date) as delivered_today,
  count(dn.id) filter (where dn.delivery_status = 'failed') as failed_total
from public.riders r
left join public.delivery_notes dn on dn.rider_id = r.id
group by r.id, r.full_name;
