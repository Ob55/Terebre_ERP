-- Terebra ERP 0004: row-level security and grants.
--   Admin  : everything.
--   Lead   : read all, write business records; not users, settings, products/prices,
--            stock adjustments, voids or credit notes (those are Admin functions).
--   Viewer : read only.
--   Supplier: own supplier's POs, PO lines, supplier invoices, payments. PO status only via set_po_status().

-- ---------------------------------------------------------------- grants
revoke all on all tables in schema public from anon;
revoke all on all functions in schema public from anon, public;
grant usage on schema public to authenticated, service_role;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant all on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to authenticated, service_role;
grant execute on all functions in schema public to authenticated, service_role;

-- Internal helpers callable only from other functions / triggers.
revoke execute on function public.refresh_invoice(uuid) from authenticated;
revoke execute on function public.refresh_supplier_invoice(uuid) from authenticated;
revoke execute on function public.notify_staff(text, text, text) from authenticated;
revoke execute on function public.next_doc_no(text) from authenticated;
grant execute on function public.next_doc_no(text) to authenticated; -- needed by column defaults

alter default privileges in schema public revoke all on tables from anon;
alter default privileges in schema public revoke execute on functions from anon, public;

-- ---------------------------------------------------------------- enable RLS everywhere
do $$
declare t text;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;

-- ---------------------------------------------------------------- staff tables (generic)
-- Read: admin, lead, viewer.  Write: admin, lead.  Delete: admin.
do $$
declare t text;
begin
  foreach t in array array[
    'customers', 'custom_mixes', 'sales_orders', 'so_lines', 'invoices', 'invoice_lines',
    'credit_notes', 'payments', 'payment_allocations', 'customer_credits', 'stk_requests',
    'goods_received', 'grn_lines', 'stock_reservations', 'reminders', 'notification_outbox',
    'product_price_history'
  ] loop
    execute format('create policy staff_select on public.%I for select to authenticated using (public.is_staff())', t);
    execute format('create policy staff_insert on public.%I for insert to authenticated with check (public.can_write())', t);
    execute format('create policy staff_update on public.%I for update to authenticated using (public.can_write()) with check (public.can_write())', t);
    execute format('create policy admin_delete on public.%I for delete to authenticated using (public.is_admin())', t);
  end loop;
end $$;

-- Admin-only writes: catalogue and prices.
create policy staff_select on public.products for select to authenticated using (public.is_staff());
create policy admin_write on public.products for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- Stock ledger: Lead posts via functions; manual adjustments and opening stock are Admin-only.
create policy staff_select on public.stock_movements for select to authenticated using (public.is_staff());
create policy staff_insert on public.stock_movements for insert to authenticated
  with check (public.is_admin() or (public.can_write() and type not in ('adjustment', 'opening')));
create policy admin_update on public.stock_movements for update to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy admin_delete on public.stock_movements for delete to authenticated using (public.is_admin());

-- Settings and numbering: everyone signed in reads settings (paybill on supplier PO PDF etc.); Admin writes.
create policy read_settings on public.settings for select to authenticated using (public.my_role() is not null);
create policy admin_write on public.settings for update to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy staff_select on public.doc_kinds for select to authenticated using (public.is_staff());
create policy admin_write on public.doc_kinds for update to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy admin_select on public.doc_sequences for select to authenticated using (public.is_admin());
create policy admin_write on public.doc_sequences for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- Profiles: users see themselves; staff see everyone; Admin manages.
create policy own_profile on public.profiles for select to authenticated
  using (id = auth.uid() or public.is_staff());
create policy admin_write on public.profiles for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- Audit log: Admin and Lead.
create policy audit_select on public.audit_log for select to authenticated
  using (public.my_role() in ('admin', 'lead'));

-- In-app notifications: your own.
create policy own_select on public.notifications for select to authenticated using (user_id = auth.uid());
create policy own_update on public.notifications for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ---------------------------------------------------------------- supplier-visible tables
create policy select_suppliers on public.suppliers for select to authenticated
  using (public.is_staff() or id = public.my_supplier_id());
create policy staff_insert on public.suppliers for insert to authenticated with check (public.can_write());
create policy staff_update on public.suppliers for update to authenticated
  using (public.can_write()) with check (public.can_write());
create policy admin_delete on public.suppliers for delete to authenticated using (public.is_admin());

create policy select_pos on public.purchase_orders for select to authenticated
  using (public.is_staff() or (supplier_id = public.my_supplier_id() and status <> 'draft'));
create policy staff_insert on public.purchase_orders for insert to authenticated with check (public.can_write());
-- Direct edits only while draft; status moves go through set_po_status().
create policy staff_update on public.purchase_orders for update to authenticated
  using (public.is_admin() or (public.can_write() and status = 'draft'))
  with check (public.is_admin() or (public.can_write() and status = 'draft'));
create policy admin_delete on public.purchase_orders for delete to authenticated using (public.is_admin());

create policy select_po_lines on public.po_lines for select to authenticated
  using (public.is_staff() or exists (
    select 1 from public.purchase_orders po
     where po.id = po_id and po.supplier_id = public.my_supplier_id() and po.status <> 'draft'));
create policy staff_write on public.po_lines for all to authenticated
  using (public.is_admin() or (public.can_write() and exists (
    select 1 from public.purchase_orders po where po.id = po_id and po.status = 'draft')))
  with check (public.is_admin() or (public.can_write() and exists (
    select 1 from public.purchase_orders po where po.id = po_id and po.status = 'draft')));

create policy select_si on public.supplier_invoices for select to authenticated
  using (public.is_staff() or supplier_id = public.my_supplier_id());
create policy insert_si on public.supplier_invoices for insert to authenticated
  with check (public.can_write() or supplier_id = public.my_supplier_id());
-- Status changes go through set_supplier_invoice_status(); Admin may edit directly.
create policy admin_update on public.supplier_invoices for update to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy admin_delete on public.supplier_invoices for delete to authenticated using (public.is_admin());

create policy select_sil on public.supplier_invoice_lines for select to authenticated
  using (public.is_staff() or exists (
    select 1 from public.supplier_invoices si
     where si.id = supplier_invoice_id and si.supplier_id = public.my_supplier_id()));
create policy insert_sil on public.supplier_invoice_lines for insert to authenticated
  with check (public.can_write() or exists (
    select 1 from public.supplier_invoices si
     where si.id = supplier_invoice_id and si.supplier_id = public.my_supplier_id() and si.status = 'submitted'));
create policy admin_update on public.supplier_invoice_lines for update to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy admin_delete on public.supplier_invoice_lines for delete to authenticated using (public.is_admin());

create policy select_sp on public.supplier_payments for select to authenticated
  using (public.is_staff() or supplier_id = public.my_supplier_id());
create policy staff_insert on public.supplier_payments for insert to authenticated with check (public.can_write());
create policy admin_update on public.supplier_payments for update to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy admin_delete on public.supplier_payments for delete to authenticated using (public.is_admin());

-- ---------------------------------------------------------------- guards RLS can't express
-- Lead must not void or override invoice status directly.
create or replace function public.invoice_update_guard() returns trigger
language plpgsql as $$
begin
  if public.is_admin() or public.is_trusted() then return new; end if;
  if new.status = 'void' and old.status <> 'void' then
    raise exception 'Only Admin can void an invoice' using errcode = '42501';
  end if;
  if new.status_override_reason is distinct from old.status_override_reason
     or new.total is distinct from old.total or new.customer_id is distinct from old.customer_id then
    raise exception 'Only Admin can change an invoice''s total, customer or status override' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger invoice_update_guard before update on public.invoices
  for each row execute function public.invoice_update_guard();

-- Manual / backdated rows need Admin, on every table that has is_manual.
create or replace function public.manual_guard() returns trigger
language plpgsql as $$
begin
  if new.is_manual and (tg_op = 'INSERT' or not old.is_manual) then
    perform public.check_manual(new.is_manual, new.manual_reason);
  end if;
  if not new.is_manual and new.txn_date <> public.today_eat() and tg_op = 'INSERT'
     and not public.is_trusted() then
    raise exception 'Backdating needs a manual entry with a reason';
  end if;
  return new;
end $$;

do $$
declare t text;
begin
  for t in select table_name from information_schema.columns
            where table_schema = 'public' and column_name = 'is_manual' loop
    execute format('create trigger manual_guard before insert or update on public.%I
                    for each row execute function public.manual_guard()', t);
  end loop;
end $$;

-- Views
grant select on public.v_stock, public.v_invoice_balance, public.v_customer_balance,
  public.v_receivables_ageing, public.v_payables_ageing, public.v_dashboard to authenticated;
