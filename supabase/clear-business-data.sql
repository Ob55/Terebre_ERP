-- Terebra ERP: clear every business record before go-live. Keeps logins (auth.users, profiles), doc_kinds and the schema.
-- Dry run (default, rolls back):  psql "<db url>" -f supabase/clear-business-data.sql
-- For real:                       psql "<db url>" -v do_commit=1 -f supabase/clear-business-data.sql
-- No CASCADE on purpose: profiles and settings reference suppliers, and CASCADE would empty them too.

\set ON_ERROR_STOP on
\if :{?do_commit}
\else
  \set do_commit 0
\endif

begin;

select 'BEFORE' as stage, t.kind, t.rows from (
  select 'suppliers' as kind, count(*) as rows from public.suppliers union all
  select 'products', count(*) from public.products union all
  select 'customers', count(*) from public.customers union all
  select 'custom mixes', count(*) from public.custom_mixes union all
  select 'sales orders', count(*) from public.sales_orders union all
  select 'invoices', count(*) from public.invoices union all
  select 'credit notes', count(*) from public.credit_notes union all
  select 'payments', count(*) from public.payments union all
  select 'stk prompts', count(*) from public.stk_requests union all
  select 'purchase orders', count(*) from public.purchase_orders union all
  select 'goods received', count(*) from public.goods_received union all
  select 'supplier invoices', count(*) from public.supplier_invoices union all
  select 'supplier payments', count(*) from public.supplier_payments union all
  select 'stock movements', count(*) from public.stock_movements union all
  select 'notifications', count(*) from public.notifications union all
  select 'outbox messages', count(*) from public.notification_outbox union all
  select 'audit log', count(*) from public.audit_log union all
  select 'document counters', count(*) from public.doc_sequences union all
  select 'logins kept', count(*) from public.profiles
) t;

-- Unlink anything that points at a supplier and must survive.
update public.settings set default_supplier_id = null where id = 1;
update public.profiles set role = 'viewer', supplier_id = null where supplier_id is not null;

truncate table
  public.payment_allocations, public.customer_credits, public.stk_requests, public.payments,
  public.credit_notes, public.invoice_lines, public.reminders, public.invoices,
  public.stock_reservations, public.so_lines, public.sales_orders,
  public.stock_movements, public.grn_lines, public.goods_received,
  public.supplier_payments, public.supplier_invoice_lines, public.supplier_invoices,
  public.po_lines, public.purchase_orders,
  public.custom_mixes, public.product_price_history, public.products,
  public.customers,
  public.notification_outbox, public.notifications
restart identity;

-- Suppliers by delete, not truncate: profiles and settings keep foreign keys to the table (already unlinked above).
delete from public.suppliers;

-- Numbering starts again at 0001.
delete from public.doc_sequences;

-- Company details go back to blank; enter the real ones under Settings.
update public.settings
   set address = null, phone = null, email = null, kra_pin = null, logo_url = null,
       paybill_no = null, invoice_footer = null
 where id = 1;

-- Last, so the clean-up's own audit rows go too.
truncate table public.audit_log restart identity;

select 'AFTER' as stage, t.kind, t.rows from (
  select 'suppliers' as kind, count(*) as rows from public.suppliers union all
  select 'products', count(*) from public.products union all
  select 'customers', count(*) from public.customers union all
  select 'invoices', count(*) from public.invoices union all
  select 'payments', count(*) from public.payments union all
  select 'purchase orders', count(*) from public.purchase_orders union all
  select 'stock movements', count(*) from public.stock_movements union all
  select 'audit log', count(*) from public.audit_log union all
  select 'logins kept', count(*) from public.profiles
) t;
select email, role, active from public.profiles order by email;

\if :do_commit
  commit;
  \echo 'COMMITTED: business data cleared.'
\else
  rollback;
  \echo 'DRY RUN: nothing was changed (rolled back). Re-run with -v do_commit=1 to apply.'
\endif
