-- Price change trigger: log every product price change
create or replace function public.log_price_change()
returns trigger language plpgsql security definer as $$
begin
  if OLD.sell_price is distinct from NEW.sell_price then
    insert into public.price_history (product_id, old_price, new_price, changed_by)
    values (NEW.id, OLD.sell_price, NEW.sell_price, auth.uid());
  end if;
  return NEW;
end;
$$;

drop trigger if exists trg_price_change on public.products;
create trigger trg_price_change
  after update of sell_price on public.products
  for each row execute function public.log_price_change();

-- Commission summary view
create or replace view public.v_commission_summary with (security_invoker = true) as
select
  a.id as agent_id, a.full_name as agent_name, a.commission_rate,
  count(distinct cs.id) as statement_count,
  coalesce(sum(cs.total_sales), 0) as lifetime_sales,
  coalesce(sum(cs.total_commission), 0) as lifetime_commission,
  coalesce(sum(case when cs.status = 'paid' then cs.total_commission else 0 end), 0) as paid_commission,
  coalesce(sum(case when cs.status != 'paid' then cs.total_commission else 0 end), 0) as unpaid_commission
from public.agents a
left join public.commission_statements cs on cs.agent_id = a.id
group by a.id, a.full_name, a.commission_rate;

-- Customer lifetime value view
create or replace view public.v_customer_lifetime with (security_invoker = true) as
select
  c.id, c.full_name, c.customer_no, c.phone, c.type, c.tier, c.loyalty_points, c.wellness_score, c.source,
  c.created_at as customer_since,
  count(distinct i.id) as invoice_count,
  coalesce(sum(i.total), 0) as lifetime_value,
  coalesce(sum(case when i.invoice_date >= current_date - interval '12 months' then i.total else 0 end), 0) as value_12m,
  max(i.invoice_date) as last_purchase,
  count(distinct so.id) as order_count
from public.customers c
left join public.invoices i on i.customer_id = c.id
left join public.sales_orders so on so.customer_id = c.id
group by c.id;

-- Budget vs actual view
create or replace view public.v_budget_vs_actual with (security_invoker = true) as
select
  b.id as budget_id, b.month, ec.id as category_id, ec.name as category_name,
  coalesce(ec.cost_centre, 'Other') as category_group,
  b.amount as budgeted, coalesce(sum(e.amount), 0) as actual,
  b.amount - coalesce(sum(e.amount), 0) as variance,
  case when b.amount > 0 then round((coalesce(sum(e.amount), 0) / b.amount * 100)::numeric, 1) else 0 end as pct_used
from public.budgets b
join public.expense_categories ec on ec.id = b.category_id
left join public.expenses e on e.category_id = ec.id
  and date_trunc('month', e.expense_date::date) = date_trunc('month', b.month)
  and e.status != 'rejected'
group by b.id, b.month, ec.id, ec.name, ec.cost_centre;

-- Delivery performance view
create or replace view public.v_delivery_performance with (security_invoker = true) as
select
  r.id as rider_id, r.full_name as rider_name,
  count(dn.id) as total_deliveries,
  count(case when dn.status = 'delivered' then 1 end) as delivered,
  count(case when dn.delivery_status = 'failed' then 1 end) as failed,
  count(case when dn.received_at is not null
    and dn.dispatched_at is not null
    and extract(epoch from (dn.received_at - dn.dispatched_at)) / 86400 <= coalesce(dz.estimated_days, 999)
    then 1 end) as on_time,
  case when count(case when dn.status = 'delivered' then 1 end) > 0
    then round(avg(case when dn.received_at is not null and dn.dispatched_at is not null
      then extract(epoch from (dn.received_at - dn.dispatched_at)) / 3600 end)::numeric, 1)
    else null end as avg_hours
from public.riders r
left join public.delivery_notes dn on dn.rider_id = r.id
left join public.delivery_zones dz on dz.id = dn.zone_id
group by r.id, r.full_name;

-- Stock valuation view
create or replace view public.v_stock_valuation with (security_invoker = true) as
select
  p.id as product_id, p.sku, p.name, p.line, p.cost_price, p.sell_price,
  coalesce(vs.on_hand, 0) as on_hand,
  coalesce(vs.on_hand, 0) * p.cost_price as cost_value,
  coalesce(vs.on_hand, 0) * p.sell_price as retail_value,
  case when p.sell_price > 0 then round(((p.sell_price - p.cost_price) / p.sell_price * 100)::numeric, 1) else 0 end as margin_pct
from public.products p
left join public.v_stock vs on vs.product_id = p.id
where p.active;

-- Subscription health view
create or replace view public.v_subscription_health with (security_invoker = true) as
select
  s.id, s.customer_id, c.full_name, s.interval_days, s.status, s.next_due,
  round((p.sell_price * s.qty)::numeric, 2) as amount,
  count(sl.id) as delivery_count,
  max(sl.created_at) as last_delivery
from public.subscriptions s
join public.customers c on c.id = s.customer_id
join public.products p on p.id = s.product_id
left join public.subscription_logs sl on sl.subscription_id = s.id and sl.event = 'delivered'
group by s.id, s.customer_id, c.full_name, s.interval_days, s.status, s.next_due, p.sell_price, s.qty;
