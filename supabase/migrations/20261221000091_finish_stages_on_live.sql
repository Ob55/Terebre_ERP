-- Terebra ERP 0091: finish on the live database what migrations 0012-0080 meant to do.
-- When stages 1-7 were applied to the live database by hand, these parts were left out.
-- On a database built from the repo they already exist, so everything here is safe to re-run.
--   * access rules: campaigns, automations, suppression list, membership tiers, lab bookings,
--     lesson progress, care notes; agents see their own orders, riders their own deliveries
--   * v_delivery_performance gets on-time count and average hours (the Reports page shows them)
--   * commission_lines links to its invoice and statement
--   * create_delivery_note: the over-delivery error message no longer shows a stray backslash

drop policy if exists admin_write_automations on public.automations;
create policy admin_write_automations on public.automations as PERMISSIVE for ALL to authenticated
  using (is_admin())
  with check (is_admin());
drop policy if exists staff_read_automations on public.automations;
create policy staff_read_automations on public.automations as PERMISSIVE for SELECT to authenticated
  using ((EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = auth.uid()) AND (profiles.role = ANY (ARRAY['admin'::user_role, 'lead'::user_role, 'viewer'::user_role])) AND profiles.active))));
drop policy if exists admin_write_campaigns on public.campaigns;
create policy admin_write_campaigns on public.campaigns as PERMISSIVE for ALL to authenticated
  using (is_admin())
  with check (is_admin());
drop policy if exists staff_read_campaigns on public.campaigns;
create policy staff_read_campaigns on public.campaigns as PERMISSIVE for SELECT to authenticated
  using ((EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = auth.uid()) AND (profiles.role = ANY (ARRAY['admin'::user_role, 'lead'::user_role, 'viewer'::user_role])) AND profiles.active))));
drop policy if exists care_read_notes on public.care_notes;
create policy care_read_notes on public.care_notes as PERMISSIVE for SELECT to authenticated
  using ((EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = auth.uid()) AND (profiles.role = ANY (ARRAY['admin'::user_role, 'lead'::user_role, 'care'::user_role])) AND profiles.active))));
drop policy if exists care_write_notes on public.care_notes;
create policy care_write_notes on public.care_notes as PERMISSIVE for INSERT to authenticated
  with check ((EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = auth.uid()) AND (profiles.role = ANY (ARRAY['admin'::user_role, 'lead'::user_role, 'care'::user_role])) AND profiles.active))));
drop policy if exists rider_own_deliveries on public.delivery_notes;
create policy rider_own_deliveries on public.delivery_notes as PERMISSIVE for SELECT to authenticated
  using (((rider_id IN ( SELECT riders.id
   FROM riders
  WHERE (riders.user_id = auth.uid()))) OR (EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = auth.uid()) AND (profiles.role = ANY (ARRAY['admin'::user_role, 'lead'::user_role, 'viewer'::user_role, 'finance'::user_role, 'care'::user_role])) AND profiles.active)))));
drop policy if exists staff_lab_bookings on public.lab_bookings;
create policy staff_lab_bookings on public.lab_bookings as PERMISSIVE for ALL to authenticated
  using (is_staff());
drop policy if exists staff_lesson_progress on public.lesson_progress;
create policy staff_lesson_progress on public.lesson_progress as PERMISSIVE for ALL to authenticated
  using (is_staff());
drop policy if exists admin_tiers on public.membership_tiers;
create policy admin_tiers on public.membership_tiers as PERMISSIVE for ALL to authenticated
  using (is_staff())
  with check (is_staff());
drop policy if exists read_tiers on public.membership_tiers;
create policy read_tiers on public.membership_tiers as PERMISSIVE for SELECT to authenticated
  using (true);
drop policy if exists agent_own_orders on public.sales_orders;
create policy agent_own_orders on public.sales_orders as PERMISSIVE for SELECT to authenticated
  using (((agent_id IN ( SELECT agents.id
   FROM agents
  WHERE (agents.user_id = auth.uid()))) OR (EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = auth.uid()) AND (profiles.role = ANY (ARRAY['admin'::user_role, 'lead'::user_role, 'viewer'::user_role, 'finance'::user_role])) AND profiles.active)))));
drop policy if exists admin_write_suppression on public.suppression_list;
create policy admin_write_suppression on public.suppression_list as PERMISSIVE for ALL to authenticated
  using (is_admin())
  with check (is_admin());
drop policy if exists staff_read_suppression on public.suppression_list;
create policy staff_read_suppression on public.suppression_list as PERMISSIVE for SELECT to authenticated
  using ((EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = auth.uid()) AND (profiles.role = ANY (ARRAY['admin'::user_role, 'lead'::user_role, 'viewer'::user_role])) AND profiles.active))));
create or replace view public.v_delivery_performance with (security_invoker = true) as
 SELECT r.id AS rider_id,
    r.full_name AS rider_name,
    count(dn.id) AS total_deliveries,
    count(
        CASE
            WHEN dn.status = 'delivered'::text THEN 1
            ELSE NULL::integer
        END) AS delivered,
    count(
        CASE
            WHEN dn.delivery_status = 'failed'::text THEN 1
            ELSE NULL::integer
        END) AS failed,
    count(
        CASE
            WHEN dn.received_at IS NOT NULL AND dn.dispatched_at IS NOT NULL AND (EXTRACT(epoch FROM dn.received_at - dn.dispatched_at) / 86400::numeric) <= COALESCE(dz.estimated_days, 999)::numeric THEN 1
            ELSE NULL::integer
        END) AS on_time,
        CASE
            WHEN count(
            CASE
                WHEN dn.status = 'delivered'::text THEN 1
                ELSE NULL::integer
            END) > 0 THEN round(avg(
            CASE
                WHEN dn.received_at IS NOT NULL AND dn.dispatched_at IS NOT NULL THEN EXTRACT(epoch FROM dn.received_at - dn.dispatched_at) / 3600::numeric
                ELSE NULL::numeric
            END), 1)
            ELSE NULL::numeric
        END AS avg_hours
   FROM riders r
     LEFT JOIN delivery_notes dn ON dn.rider_id = r.id
     LEFT JOIN delivery_zones dz ON dz.id = dn.zone_id
  GROUP BY r.id, r.full_name;
grant select on public.v_delivery_performance to authenticated, service_role;
CREATE OR REPLACE FUNCTION public.create_delivery_note(p jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  so public.sales_orders; inv public.invoices;
  l jsonb; sol public.so_lines; prod public.products;
  v_dn uuid; v_dn_no text;
  v_qty numeric; v_prev numeric;
  v_fully_delivered boolean := true;
  v_manual boolean := coalesce((p ->> 'is_manual')::boolean, false);
  v_reason text := nullif(p ->> 'manual_reason', '');
begin
  perform public.require_role('admin', 'lead');
  perform public.check_manual(v_manual, v_reason);

  select * into so from public.sales_orders where id = (p ->> 'so_id')::uuid for update;
  if not found then raise exception 'Sales order not found'; end if;
  if so.status not in ('open', 'part_delivered') then
    raise exception 'Can only deliver an open order (this one is %)', so.status;
  end if;

  select * into inv from public.invoices where so_id = so.id and status <> 'void' limit 1;

  insert into public.delivery_notes (
    so_id, invoice_id, customer_id, delivery_date,
    delivery_address, delivered_by, notes,
    is_manual, manual_reason, txn_date
  ) values (
    so.id, inv.id, so.customer_id,
    coalesce((p ->> 'delivery_date')::date, public.today_eat()),
    nullif(p ->> 'delivery_address', ''),
    nullif(p ->> 'delivered_by', ''),
    p ->> 'notes',
    v_manual, v_reason,
    case when v_manual then coalesce((p ->> 'txn_date')::date, public.today_eat()) else public.today_eat() end
  ) returning id, dn_no into v_dn, v_dn_no;

  if jsonb_array_length(coalesce(p -> 'lines', '[]')) = 0 then
    raise exception 'A delivery note needs at least one line';
  end if;

  for l in select * from jsonb_array_elements(p -> 'lines') loop
    v_qty := (l ->> 'delivered')::numeric;
    continue when coalesce(v_qty, 0) <= 0;

    select * into sol from public.so_lines where id = (l ->> 'so_line_id')::uuid and so_id = so.id;
    if not found then raise exception 'SO line % is not on this order', l ->> 'so_line_id'; end if;

    -- Check how much has been delivered previously for this SO line.
    select coalesce(sum(dl.delivered), 0) into v_prev
      from public.dn_lines dl where dl.so_line_id = sol.id;

    if v_prev + v_qty > sol.qty then
      raise exception 'Delivering % of "%" would exceed the % ordered (% already delivered)',
        v_qty, sol.description, sol.qty, v_prev;
    end if;

    insert into public.dn_lines (dn_id, so_line_id, description, unit, ordered, delivered)
    values (v_dn, sol.id, sol.description, 'unit', sol.qty, v_qty);

    -- Stock deduction for stock products.
    if sol.product_id is not null then
      select * into prod from public.products where id = sol.product_id;
      if prod.type = 'stock' then
        insert into public.stock_movements (product_id, qty, type, ref_table, ref_id)
        values (sol.product_id, -v_qty, 'delivery', 'delivery_notes', v_dn);
      end if;
    end if;

    -- Partially release stock reservations.
    update public.stock_reservations
       set released_at = now(), release_reason = 'delivered'
     where id = (select sr.id from public.stock_reservations sr where sr.so_line_id = sol.id and sr.released_at is null limit 1);

    -- Check if this SO line is now fully delivered.
    if v_prev + v_qty < sol.qty then
      v_fully_delivered := false;
    end if;
  end loop;

  if not exists (select 1 from public.dn_lines where dn_id = v_dn) then
    raise exception 'A delivery note needs at least one line with a delivered quantity';
  end if;

  -- Also check if any other SO lines are not yet fully delivered.
  if v_fully_delivered then
    if exists (
      select 1 from public.so_lines x
      where x.so_id = so.id
        and x.qty > coalesce((select sum(dl.delivered) from public.dn_lines dl where dl.so_line_id = x.id), 0)
    ) then
      v_fully_delivered := false;
    end if;
  end if;

  if v_fully_delivered then
    update public.sales_orders set status = 'delivered', delivered_at = now() where id = so.id;
    update public.delivery_notes set status = 'delivered' where id = v_dn;
  else
    update public.sales_orders set status = 'part_delivered' where id = so.id;
    update public.delivery_notes set status = 'partial' where id = v_dn;
  end if;

  return jsonb_build_object('dn_id', v_dn, 'dn_no', v_dn_no);
end $function$
;

do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'commission_lines_invoice_id_fkey') then
    alter table public.commission_lines add constraint commission_lines_invoice_id_fkey
      foreign key (invoice_id) references public.invoices(id);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'commission_lines_statement_id_fkey') then
    alter table public.commission_lines add constraint commission_lines_statement_id_fkey
      foreign key (statement_id) references public.commission_statements(id);
  end if;
end $$;
