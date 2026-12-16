-- Terebra ERP 0002: role helpers, numbering, business functions, views.

-- ---------------------------------------------------------------- role helpers
create or replace function public.my_role() returns public.user_role
language sql stable security definer set search_path = public as $$
  select role from public.profiles where id = auth.uid() and active
$$;

create or replace function public.my_supplier_id() returns uuid
language sql stable security definer set search_path = public as $$
  select supplier_id from public.profiles where id = auth.uid() and active and role = 'supplier'
$$;

-- Service-role API calls, and direct database sessions (migrations, seed, scripts).
create or replace function public.is_trusted() returns boolean
language sql stable as $$
  select coalesce(auth.role(), '') = 'service_role' or session_user in ('postgres', 'supabase_admin')
$$;

create or replace function public.is_admin() returns boolean
language sql stable as $$ select coalesce(public.my_role() = 'admin', false) $$;

create or replace function public.can_write() returns boolean
language sql stable as $$ select coalesce(public.my_role() in ('admin', 'lead'), false) $$;

create or replace function public.is_staff() returns boolean
language sql stable as $$ select coalesce(public.my_role() in ('admin', 'lead', 'viewer'), false) $$;

create or replace function public.require_role(variadic roles text[]) returns void
language plpgsql stable as $$
begin
  if public.is_trusted() then return; end if;
  if public.my_role() is null or not (public.my_role()::text = any (roles)) then
    raise exception 'Permission denied: this needs the % role', array_to_string(roles, ' or ')
      using errcode = '42501';
  end if;
end $$;

-- Manual / backdated entry is Admin-only.
create or replace function public.check_manual(p_is_manual boolean, p_reason text) returns void
language plpgsql stable as $$
begin
  if coalesce(p_is_manual, false) then
    if not (public.is_admin() or public.is_trusted()) then
      raise exception 'Only Admin can make manual entries' using errcode = '42501';
    end if;
    if coalesce(trim(p_reason), '') = '' then
      raise exception 'A manual entry needs a reason or reference';
    end if;
  end if;
end $$;

create or replace function public.normalize_phone(p text) returns text
language sql immutable as $$
  select case
    when d ~ '^0[17][0-9]{8}$' then '254' || substr(d, 2)
    when d ~ '^[17][0-9]{8}$'  then '254' || d
    else d end
  from (select regexp_replace(coalesce(p, ''), '[^0-9]', '', 'g') as d) x
$$;

-- ---------------------------------------------------------------- numbering
insert into public.doc_kinds (kind, prefix, per_year, pad) values
  ('customer',         'CUS', false, 4),
  ('sales_order',      'SO',  true,  4),
  ('invoice',          'TB',  true,  4),
  ('credit_note',      'CN',  true,  4),
  ('purchase_order',   'PO',  true,  4),
  ('grn',              'GRN', true,  4),
  ('supplier_invoice', 'SI',  true,  4);

-- Gapless: the counter row is locked until the calling transaction ends, and a
-- rollback undoes the increment, so numbers are never skipped or reused.
create or replace function public.next_doc_no(p_kind text) returns text
language plpgsql volatile security definer set search_path = public as $$
declare k public.doc_kinds; y int; n int;
begin
  select * into k from public.doc_kinds where kind = p_kind;
  if not found then raise exception 'Unknown document kind %', p_kind; end if;
  y := case when k.per_year then extract(year from public.today_eat())::int else 0 end;
  insert into public.doc_sequences (kind, year, last_no) values (p_kind, y, 1)
  on conflict (kind, year) do update set last_no = public.doc_sequences.last_no + 1
  returning last_no into n;
  return k.prefix || '-' || case when k.per_year then y || '-' else '' end || lpad(n::text, k.pad, '0');
end $$;

alter table public.customers         alter column customer_no set default public.next_doc_no('customer');
alter table public.sales_orders      alter column so_no       set default public.next_doc_no('sales_order');
alter table public.invoices          alter column invoice_no  set default public.next_doc_no('invoice');
alter table public.credit_notes      alter column cn_no       set default public.next_doc_no('credit_note');
alter table public.purchase_orders   alter column po_no       set default public.next_doc_no('purchase_order');
alter table public.goods_received    alter column grn_no      set default public.next_doc_no('grn');
alter table public.supplier_invoices alter column inv_no      set default public.next_doc_no('supplier_invoice');

-- ---------------------------------------------------------------- users
-- Role and supplier come from app_metadata (service-role only), never from user_metadata.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, full_name, role, supplier_id)
  values (
    new.id, new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    coalesce((new.raw_app_meta_data ->> 'app_role')::public.user_role, 'viewer'),
    nullif(new.raw_app_meta_data ->> 'supplier_id', '')::uuid
  )
  on conflict (id) do nothing;
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.notify_staff(p_title text, p_body text, p_link text) returns void
language sql security definer set search_path = public as $$
  insert into public.notifications (user_id, title, body, link)
  select id, p_title, p_body, p_link from public.profiles where active and role in ('admin', 'lead')
$$;

-- ---------------------------------------------------------------- catalogue
create or replace function public.log_price_change() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' or new.cost_price is distinct from old.cost_price
                      or new.sell_price is distinct from old.sell_price then
    insert into public.product_price_history (product_id, cost_price, sell_price)
    values (new.id, new.cost_price, new.sell_price);
  end if;
  return null;
end $$;

create trigger log_price_change after insert or update on public.products
  for each row execute function public.log_price_change();

-- ---------------------------------------------------------------- procure to pay
create or replace function public.refresh_po_total() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_po uuid := coalesce(new.po_id, old.po_id);
begin
  update public.purchase_orders
     set total = coalesce((select sum(line_total) from public.po_lines where po_id = v_po), 0)
   where id = v_po;
  return null;
end $$;

create trigger refresh_po_total after insert or update or delete on public.po_lines
  for each row execute function public.refresh_po_total();

-- PO status changes. Suppliers change status only through here (no direct UPDATE).
create or replace function public.set_po_status(p_po uuid, p_status public.po_status, p_reason text default null)
returns public.purchase_orders
language plpgsql security definer set search_path = public as $$
declare
  po public.purchase_orders;
  r public.user_role := public.my_role();
  supplier_moves boolean;
  staff_moves boolean;
begin
  select * into po from public.purchase_orders where id = p_po for update;
  if not found then raise exception 'Purchase order not found'; end if;

  supplier_moves := (po.status, p_status) in (
    ('submitted', 'accepted'), ('submitted', 'rejected'),
    ('accepted', 'in_production'), ('accepted', 'ready'), ('in_production', 'ready'));
  staff_moves := (po.status, p_status) in (
    ('draft', 'submitted'), ('draft', 'cancelled'), ('submitted', 'cancelled'),
    ('rejected', 'draft'), ('received', 'closed'));

  if public.is_trusted() or r = 'admin' then
    -- Admin may act for the supplier, and override any other move with a reason.
    if not (supplier_moves or staff_moves) and coalesce(trim(p_reason), '') = '' then
      raise exception 'Overriding a PO status from % to % needs a reason', po.status, p_status;
    end if;
  elsif r = 'supplier' then
    if po.supplier_id is distinct from public.my_supplier_id() then
      raise exception 'Purchase order not found' using errcode = '42501';
    end if;
    if not supplier_moves then
      raise exception 'A supplier cannot move a PO from % to %', po.status, p_status using errcode = '42501';
    end if;
  elsif r = 'lead' then
    if not staff_moves then
      raise exception 'Terebra Lead cannot move a PO from % to %', po.status, p_status using errcode = '42501';
    end if;
  else
    raise exception 'Permission denied' using errcode = '42501';
  end if;

  if p_status = 'rejected' and coalesce(trim(p_reason), '') = '' then
    raise exception 'Rejecting a PO needs a reason';
  end if;
  if p_status = 'submitted' and not exists (select 1 from public.po_lines where po_id = p_po) then
    raise exception 'Add at least one line before submitting the PO';
  end if;

  update public.purchase_orders set
    status = p_status,
    submitted_at = case when p_status = 'submitted' then now() else submitted_at end,
    accepted_at = case when p_status = 'accepted' then now() else accepted_at end,
    rejected_reason = case when p_status = 'rejected' then p_reason
                           when p_status = 'draft' then null else rejected_reason end
  where id = p_po
  returning * into po;

  if p_status in ('accepted', 'rejected', 'in_production', 'ready') then
    perform public.notify_staff('PO ' || po.po_no || ' is ' || replace(p_status::text, '_', ' '),
                                p_reason, '/purchase-orders/' || po.id);
  end if;
  return po;
end $$;

create or replace function public.post_grn(p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  po public.purchase_orders;
  v_grn uuid; v_grn_no text; l jsonb; pl public.po_lines; v_qty numeric; v_prev numeric;
  v_manual boolean := coalesce((p ->> 'is_manual')::boolean, false);
  v_reason text := nullif(p ->> 'manual_reason', '');
begin
  perform public.require_role('admin', 'lead');
  perform public.check_manual(v_manual, v_reason);

  select * into po from public.purchase_orders where id = (p ->> 'po_id')::uuid for update;
  if not found then raise exception 'Purchase order not found'; end if;
  if po.status not in ('accepted', 'in_production', 'ready', 'received') then
    raise exception 'Goods can only be received against an accepted PO (this one is %)', po.status;
  end if;
  if jsonb_array_length(coalesce(p -> 'lines', '[]')) = 0 then
    raise exception 'A GRN needs at least one line';
  end if;

  insert into public.goods_received (po_id, received_at, notes, is_manual, manual_reason, txn_date)
  values (po.id, coalesce((p ->> 'received_at')::timestamptz, now()), p ->> 'notes', v_manual, v_reason,
          case when v_manual then coalesce((p ->> 'txn_date')::date, public.today_eat()) else public.today_eat() end)
  returning id, grn_no into v_grn, v_grn_no;

  for l in select * from jsonb_array_elements(p -> 'lines') loop
    v_qty := (l ->> 'qty')::numeric;
    continue when coalesce(v_qty, 0) <= 0;
    select * into pl from public.po_lines where id = (l ->> 'po_line_id')::uuid and po_id = po.id;
    if not found then raise exception 'PO line % is not on this PO', l ->> 'po_line_id'; end if;
    select coalesce(sum(gl.qty), 0) into v_prev from public.grn_lines gl where gl.po_line_id = pl.id;
    if v_prev + v_qty > pl.qty then
      raise exception 'Receiving % of "%" would exceed the % ordered (% already received)', v_qty, pl.description, pl.qty, v_prev;
    end if;
    insert into public.grn_lines (grn_id, po_line_id, qty) values (v_grn, pl.id, v_qty);
    -- Custom mixes bypass stock.
    if pl.product_id is not null and (select type from public.products where id = pl.product_id) = 'stock' then
      insert into public.stock_movements (product_id, qty, type, ref_table, ref_id)
      values (pl.product_id, v_qty, 'grn', 'goods_received', v_grn);
    end if;
  end loop;

  if not exists (select 1 from public.grn_lines where grn_id = v_grn) then
    raise exception 'A GRN needs at least one line with a quantity';
  end if;

  -- Fully received?
  if not exists (
    select 1 from public.po_lines x
    where x.po_id = po.id
      and x.qty > coalesce((select sum(gl.qty) from public.grn_lines gl where gl.po_line_id = x.id), 0)
  ) then
    update public.purchase_orders set status = 'received' where id = po.id;
  end if;

  return jsonb_build_object('grn_id', v_grn, 'grn_no', v_grn_no);
end $$;

-- Supplier invoice defaults and guards.
create or replace function public.supplier_invoice_before() returns trigger
language plpgsql security definer set search_path = public as $$
declare po public.purchase_orders; v_terms int;
begin
  if new.po_id is not null then
    select * into po from public.purchase_orders where id = new.po_id;
    new.supplier_id := po.supplier_id;
  end if;

  if public.my_role() = 'supplier' and not public.is_trusted() then
    if tg_op = 'INSERT' then
      if new.supplier_id is distinct from public.my_supplier_id() or po.id is null then
        raise exception 'Invoice must be raised against one of your purchase orders' using errcode = '42501';
      end if;
      if po.status not in ('accepted', 'in_production', 'ready', 'received') then
        raise exception 'You can only invoice an accepted PO (this one is %)', po.status;
      end if;
      new.status := 'submitted';
      new.is_manual := false;
      new.amount_paid := 0;
      new.total := 0;
    end if;
  end if;

  if tg_op = 'INSERT' then
    select coalesce(s.terms_days, st.supplier_terms_days, 30) into v_terms
      from public.suppliers s cross join public.settings st where s.id = new.supplier_id;
    new.due_date := coalesce(new.due_date, new.invoice_date + coalesce(v_terms, 30));
  end if;
  return new;
end $$;

create trigger supplier_invoice_before before insert or update on public.supplier_invoices
  for each row execute function public.supplier_invoice_before();

create or replace function public.supplier_invoice_after_insert() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform public.notify_staff('Supplier invoice ' || new.inv_no || ' submitted', new.supplier_ref,
                              '/supplier-invoices/' || new.id);
  return null;
end $$;

create trigger supplier_invoice_after_insert after insert on public.supplier_invoices
  for each row execute function public.supplier_invoice_after_insert();

-- Lines copy from the PO; a supplier may only lower the quantity.
create or replace function public.supplier_invoice_line_before() returns trigger
language plpgsql security definer set search_path = public as $$
declare pl public.po_lines;
begin
  if new.po_line_id is not null then
    select * into pl from public.po_lines where id = new.po_line_id;
    if pl.po_id is distinct from (select po_id from public.supplier_invoices where id = new.supplier_invoice_id) then
      raise exception 'Invoice line must come from the same PO';
    end if;
    if new.qty > pl.qty then
      raise exception 'Invoiced quantity for "%" cannot exceed the % ordered', pl.description, pl.qty;
    end if;
    if not (public.is_admin() or public.is_trusted()) then
      new.unit_cost := pl.unit_cost;
      new.description := pl.description;
    end if;
  elsif not (public.is_admin() or public.is_trusted()) then
    raise exception 'Invoice lines must come from the PO';
  end if;
  return new;
end $$;

create trigger supplier_invoice_line_before before insert or update on public.supplier_invoice_lines
  for each row execute function public.supplier_invoice_line_before();

create or replace function public.refresh_supplier_invoice(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare si public.supplier_invoices; v_total numeric; v_paid numeric; v_status public.si_status;
begin
  select * into si from public.supplier_invoices where id = p_id for update;
  if not found then return; end if;
  if exists (select 1 from public.supplier_invoice_lines where supplier_invoice_id = p_id) then
    select sum(line_total) into v_total from public.supplier_invoice_lines where supplier_invoice_id = p_id;
  else
    v_total := si.total;  -- opening balances carry a total with no lines
  end if;
  select coalesce(sum(amount), 0) into v_paid from public.supplier_payments where supplier_invoice_id = p_id;
  v_status := case
    when v_paid >= v_total and v_total > 0 then 'paid'
    when v_paid > 0 then 'part_paid'
    when si.status in ('paid', 'part_paid') then 'approved'
    else si.status end;
  update public.supplier_invoices set total = v_total, amount_paid = v_paid, status = v_status
   where id = p_id and (total, amount_paid, status) is distinct from (v_total, v_paid, v_status);
end $$;

create or replace function public.supplier_invoice_lines_after() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform public.refresh_supplier_invoice(coalesce(new.supplier_invoice_id, old.supplier_invoice_id));
  return null;
end $$;

create trigger supplier_invoice_lines_after after insert or update or delete on public.supplier_invoice_lines
  for each row execute function public.supplier_invoice_lines_after();

create or replace function public.set_supplier_invoice_status(p_id uuid, p_status public.si_status, p_reason text default null)
returns public.supplier_invoices
language plpgsql security definer set search_path = public as $$
declare si public.supplier_invoices;
begin
  perform public.require_role('admin', 'lead');
  select * into si from public.supplier_invoices where id = p_id for update;
  if not found then raise exception 'Supplier invoice not found'; end if;

  if p_status = 'approved' then
    if si.status not in ('submitted', 'disputed') then
      raise exception 'Only a submitted or disputed invoice can be approved (this one is %)', si.status;
    end if;
    if si.po_id is not null and not exists (select 1 from public.goods_received where po_id = si.po_id)
       and not public.is_admin() then
      raise exception 'Record the goods received (GRN) before approving this invoice';
    end if;
    update public.supplier_invoices set status = 'approved', approved_at = now(), approved_by = auth.uid(),
           dispute_reason = null where id = p_id returning * into si;
  elsif p_status = 'disputed' then
    if coalesce(trim(p_reason), '') = '' then raise exception 'Disputing an invoice needs a reason'; end if;
    if si.status not in ('submitted', 'approved') then
      raise exception 'Only a submitted or approved invoice can be disputed (this one is %)', si.status;
    end if;
    update public.supplier_invoices set status = 'disputed', dispute_reason = p_reason
     where id = p_id returning * into si;
  else
    raise exception 'Paid and part paid follow from recorded payments';
  end if;
  return si;
end $$;

create or replace function public.supplier_payment_before() returns trigger
language plpgsql security definer set search_path = public as $$
declare si public.supplier_invoices;
begin
  select * into si from public.supplier_invoices where id = new.supplier_invoice_id for update;
  if not found then raise exception 'Supplier invoice not found'; end if;
  new.supplier_id := si.supplier_id;
  perform public.check_manual(new.is_manual, new.manual_reason);
  if si.status not in ('approved', 'part_paid') and not (new.is_manual or public.is_trusted()) then
    raise exception 'Approve the invoice before recording a payment (it is %)', si.status;
  end if;
  if new.amount > si.total - si.amount_paid then
    raise exception 'Payment of % is more than the % still owed', new.amount, si.total - si.amount_paid;
  end if;
  return new;
end $$;

create trigger supplier_payment_before before insert on public.supplier_payments
  for each row execute function public.supplier_payment_before();

create or replace function public.supplier_payment_after() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform public.refresh_supplier_invoice(coalesce(new.supplier_invoice_id, old.supplier_invoice_id));
  return null;
end $$;

create trigger supplier_payment_after after insert or update or delete on public.supplier_payments
  for each row execute function public.supplier_payment_after();

-- ---------------------------------------------------------------- order to cash
create or replace function public.refresh_invoice(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare inv public.invoices; v_paid numeric; v_cred numeric; v_status public.invoice_status;
begin
  select * into inv from public.invoices where id = p_id for update;
  if not found then return; end if;
  v_paid := coalesce((select sum(amount) from public.payment_allocations where invoice_id = p_id), 0)
          + coalesce((select -sum(amount) from public.customer_credits where invoice_id = p_id and amount < 0), 0);
  v_cred := coalesce((select sum(amount) from public.credit_notes where invoice_id = p_id), 0);
  v_status := case
    when inv.status = 'void' then 'void'
    when inv.status_override_reason is not null then inv.status   -- Admin override sticks
    when inv.total - v_paid - v_cred <= 0 then 'paid'
    when inv.due_date < public.today_eat() then 'overdue'
    when v_paid + v_cred > 0 then 'part_paid'
    else 'unpaid' end;
  update public.invoices set amount_paid = v_paid, credited = v_cred, status = v_status
   where id = p_id and (amount_paid, credited, status) is distinct from (v_paid, v_cred, v_status);
end $$;

-- Apply a customer's credit balance to an invoice. Returns the amount applied.
create or replace function public.apply_customer_credit(p_invoice uuid) returns numeric
language plpgsql security definer set search_path = public as $$
declare inv public.invoices; v_avail numeric; v_amt numeric;
begin
  perform public.require_role('admin', 'lead');
  select * into inv from public.invoices where id = p_invoice for update;
  if not found or inv.status = 'void' then return 0; end if;
  perform 1 from public.customers where id = inv.customer_id for update;  -- serialise per customer
  select coalesce(sum(amount), 0) into v_avail from public.customer_credits where customer_id = inv.customer_id;
  v_amt := least(v_avail, inv.total - inv.amount_paid - inv.credited);
  if v_amt > 0 then
    insert into public.customer_credits (customer_id, amount, invoice_id, note)
    values (inv.customer_id, -v_amt, inv.id, 'Credit applied to ' || inv.invoice_no);
    perform public.refresh_invoice(inv.id);
  end if;
  return greatest(v_amt, 0);
end $$;

-- Allocate a payment to an invoice; anything left over becomes customer credit.
-- With no invoice, the whole unallocated amount goes to the customer's credit.
create or replace function public.apply_payment(p_payment uuid, p_invoice uuid default null, p_customer uuid default null)
returns numeric
language plpgsql security definer set search_path = public as $$
declare
  pay public.payments; inv public.invoices;
  v_unalloc numeric; v_amt numeric := 0; v_customer uuid;
begin
  perform public.require_role('admin', 'lead');
  select * into pay from public.payments where id = p_payment for update;
  if not found then raise exception 'Payment not found'; end if;

  v_unalloc := pay.amount
    - coalesce((select sum(amount) from public.payment_allocations where payment_id = p_payment), 0)
    - coalesce((select sum(amount) from public.customer_credits where payment_id = p_payment and amount > 0), 0);
  if v_unalloc <= 0 then raise exception 'This payment is already fully allocated'; end if;

  v_customer := coalesce(pay.customer_id, p_customer);
  if p_invoice is not null then
    select * into inv from public.invoices where id = p_invoice for update;
    if not found then raise exception 'Invoice not found'; end if;
    if inv.status = 'void' then raise exception 'Cannot apply a payment to a void invoice'; end if;
    if v_customer is not null and v_customer <> inv.customer_id then
      raise exception 'This payment belongs to a different customer';
    end if;
    v_customer := inv.customer_id;
    v_amt := least(v_unalloc, greatest(inv.total - inv.amount_paid - inv.credited, 0));
    if v_amt > 0 then
      insert into public.payment_allocations (payment_id, invoice_id, amount) values (p_payment, inv.id, v_amt);
      perform public.refresh_invoice(inv.id);
    end if;
    v_unalloc := v_unalloc - v_amt;
  end if;

  if v_customer is null then
    raise exception 'Choose an invoice or a customer for this payment';
  end if;
  if v_unalloc > 0 then
    insert into public.customer_credits (customer_id, amount, payment_id, note)
    values (v_customer, v_unalloc, p_payment, 'Overpayment from ' || coalesce(pay.mpesa_trans_id, pay.reference, 'payment'));
  end if;

  update public.payments set
    customer_id = v_customer,
    invoice_id = coalesce(invoice_id, case when v_amt > 0 then p_invoice end),
    match_status = case when exists (select 1 from public.payment_allocations where payment_id = p_payment)
                        then 'matched' else 'credit' end::public.match_status,
    matched_at = now(),
    matched_by = auth.uid()
  where id = p_payment;
  return v_amt;
end $$;

-- Automatic matching: invoice number, then customer number or phone (oldest open invoice), else unmatched.
create or replace function public.match_payment(p_payment uuid) returns public.match_status
language plpgsql security definer set search_path = public as $$
declare pay public.payments; v_ref text; v_inv uuid; v_cust uuid;
begin
  perform public.require_role('admin', 'lead');
  select * into pay from public.payments where id = p_payment;
  if not found then raise exception 'Payment not found'; end if;
  if pay.match_status <> 'unmatched' then return pay.match_status; end if;

  -- Customers type the account number on a phone: ignore case, spaces, dashes and other punctuation.
  v_ref := upper(regexp_replace(coalesce(pay.bill_ref, ''), '[^A-Za-z0-9]', '', 'g'));
  if v_ref <> '' then
    select id into v_inv from public.invoices
     where upper(regexp_replace(invoice_no, '[^A-Za-z0-9]', '', 'g')) = v_ref and status <> 'void';
    if v_inv is not null then
      perform public.apply_payment(p_payment, v_inv);
      return (select match_status from public.payments where id = p_payment);
    end if;

    select id into v_cust from public.customers
     where upper(regexp_replace(customer_no, '[^A-Za-z0-9]', '', 'g')) = v_ref
        or (v_ref ~ '^[0-9]{9,12}$' and public.normalize_phone(phone) = public.normalize_phone(v_ref))
     order by created_at limit 1;
    if v_cust is not null then
      select id into v_inv from public.invoices
       where customer_id = v_cust and status in ('unpaid', 'part_paid', 'overdue')
       order by invoice_date, created_at limit 1;
      perform public.apply_payment(p_payment, v_inv, v_cust);
      return (select match_status from public.payments where id = p_payment);
    end if;
  end if;

  perform public.notify_staff('Unmatched payment ' || coalesce(pay.mpesa_trans_id, pay.reference, ''),
                              'KES ' || pay.amount || ' from ' || coalesce(pay.payer_name, pay.msisdn, 'unknown')
                              || ', reference "' || coalesce(pay.bill_ref, '') || '"', '/payments?tab=unmatched');
  return 'unmatched';
end $$;

-- Sales order + instant invoice, in one transaction.
-- p: {customer_id, notes, order_discount, is_manual, manual_reason, txn_date,
--     lines: [{product_id | custom_mix_id | new_mix: {name, recipe_text}, description?, qty, unit_price?, discount?}]}
create or replace function public.create_sales_order(p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  s public.settings; prod public.products; mix public.custom_mixes; l jsonb;
  v_cust uuid := (p ->> 'customer_id')::uuid;
  v_manual boolean := coalesce((p ->> 'is_manual')::boolean, false);
  v_reason text := nullif(p ->> 'manual_reason', '');
  v_date date; v_so uuid; v_so_no text; v_line uuid; v_inv uuid; v_inv_no text; v_po uuid;
  v_qty numeric; v_price numeric; v_disc numeric; v_desc text;
  v_sub numeric := 0; v_disc_total numeric := 0;
begin
  perform public.require_role('admin', 'lead');
  perform public.check_manual(v_manual, v_reason);
  v_date := case when v_manual then coalesce((p ->> 'txn_date')::date, public.today_eat()) else public.today_eat() end;

  if not exists (select 1 from public.customers where id = v_cust and active) then
    raise exception 'Customer not found or inactive';
  end if;
  if jsonb_array_length(coalesce(p -> 'lines', '[]')) = 0 then
    raise exception 'A sales order needs at least one line';
  end if;
  select * into s from public.settings where id = 1;

  insert into public.sales_orders (customer_id, order_discount, notes, is_manual, manual_reason, txn_date)
  values (v_cust, coalesce((p ->> 'order_discount')::numeric, 0), p ->> 'notes', v_manual, v_reason, v_date)
  returning id, so_no into v_so, v_so_no;

  for l in select * from jsonb_array_elements(p -> 'lines') loop
    v_qty := (l ->> 'qty')::numeric;
    v_disc := coalesce(nullif(l ->> 'discount', '')::numeric, 0);
    if coalesce(v_qty, 0) <= 0 then raise exception 'Every line needs a quantity above zero'; end if;

    if nullif(l ->> 'product_id', '') is not null then
      select * into prod from public.products where id = (l ->> 'product_id')::uuid and active;
      if not found then raise exception 'Product not found or inactive'; end if;
      v_price := coalesce(nullif(l ->> 'unit_price', '')::numeric, prod.sell_price);
      -- Catalogue prices are Admin's; others adjust with a discount instead.
      if v_price <> prod.sell_price and not (public.is_admin() or public.is_trusted()) then
        raise exception 'Only Admin can change the price of "%". Use a discount with a reason instead.', prod.name
          using errcode = '42501';
      end if;
      v_desc := coalesce(nullif(l ->> 'description', ''), prod.name);
      insert into public.so_lines (so_id, product_id, description, qty, unit_price, discount)
      values (v_so, prod.id, v_desc, v_qty, v_price, v_disc) returning id into v_line;
      if prod.type = 'stock' then
        insert into public.stock_reservations (product_id, so_line_id, qty) values (prod.id, v_line, v_qty);
      end if;
    else
      if l ? 'new_mix' then
        -- A new custom mix recorded on the order, linked to this customer.
        if coalesce(trim(l -> 'new_mix' ->> 'name'), '') = '' then
          raise exception 'A new custom mix needs a name';
        end if;
        insert into public.custom_mixes (name, recipe_text, customer_id, default_price)
        values (trim(l -> 'new_mix' ->> 'name'), nullif(l -> 'new_mix' ->> 'recipe_text', ''), v_cust,
                nullif(l ->> 'unit_price', '')::numeric)
        returning * into mix;
      else
        select * into mix from public.custom_mixes where id = nullif(l ->> 'custom_mix_id', '')::uuid and active;
        if not found then raise exception 'Each line needs a product or a custom mix'; end if;
      end if;
      v_price := coalesce(nullif(l ->> 'unit_price', '')::numeric, mix.default_price);
      if v_price is null then raise exception 'Custom mix "%" needs a unit price', mix.name; end if;
      v_desc := coalesce(nullif(l ->> 'description', ''), 'Custom mix: ' || mix.name);
      insert into public.so_lines (so_id, custom_mix_id, description, qty, unit_price, discount)
      values (v_so, mix.id, v_desc, v_qty, v_price, v_disc) returning id into v_line;

      -- Custom mixes are made to order: add them to the default supplier's draft PO.
      if s.default_supplier_id is not null then
        if v_po is null then
          select id into v_po from public.purchase_orders
           where supplier_id = s.default_supplier_id and status = 'draft'
           order by created_at desc limit 1;
          if v_po is null then
            insert into public.purchase_orders (supplier_id, notes)
            values (s.default_supplier_id, 'Custom mixes for customer orders') returning id into v_po;
          end if;
        end if;
        insert into public.po_lines (po_id, custom_mix_id, description, recipe_text, qty, unit_cost, so_line_id)
        values (v_po, mix.id, v_desc || ' (for ' || v_so_no || ')', mix.recipe_text, v_qty, 0, v_line);
      end if;
    end if;

    v_sub := v_sub + round(v_qty * v_price, 2);
    v_disc_total := v_disc_total + v_disc;
  end loop;

  v_disc_total := v_disc_total + coalesce((p ->> 'order_discount')::numeric, 0);
  if v_disc_total > v_sub then raise exception 'Discounts are larger than the order value'; end if;
  if v_disc_total > 0 and coalesce(trim(p ->> 'notes'), '') = '' then
    raise exception 'A discount needs a reason in the notes';
  end if;

  insert into public.invoices (so_id, customer_id, invoice_date, due_date, subtotal, discount, total,
                               is_manual, manual_reason, txn_date)
  values (v_so, v_cust, v_date, v_date + s.customer_terms_days, v_sub, v_disc_total, v_sub - v_disc_total,
          v_manual, v_reason, v_date)
  returning id, invoice_no into v_inv, v_inv_no;

  insert into public.invoice_lines (invoice_id, so_line_id, description, qty, unit_price, discount)
  select v_inv, id, description, qty, unit_price, discount from public.so_lines where so_id = v_so order by created_at;

  perform public.apply_customer_credit(v_inv);
  perform public.refresh_invoice(v_inv);

  return jsonb_build_object('so_id', v_so, 'so_no', v_so_no, 'invoice_id', v_inv,
                            'invoice_no', v_inv_no, 'po_id', v_po);
end $$;

create or replace function public.deliver_so(p_so uuid, p_delivered_at timestamptz default now())
returns void
language plpgsql security definer set search_path = public as $$
declare so public.sales_orders;
begin
  perform public.require_role('admin', 'lead');
  select * into so from public.sales_orders where id = p_so for update;
  if not found then raise exception 'Sales order not found'; end if;
  if so.status <> 'open' then raise exception 'Only an open sales order can be delivered (this one is %)', so.status; end if;
  if exists (select 1 from public.invoices where so_id = p_so and status = 'void') then
    raise exception 'The invoice for this order is void';
  end if;

  insert into public.stock_movements (product_id, qty, type, ref_table, ref_id)
  select l.product_id, -l.qty, 'delivery', 'sales_orders', p_so
    from public.so_lines l join public.products pr on pr.id = l.product_id
   where l.so_id = p_so and pr.type = 'stock';

  update public.stock_reservations set released_at = now(), release_reason = 'delivered'
   where released_at is null and so_line_id in (select id from public.so_lines where so_id = p_so);

  update public.sales_orders set status = 'delivered', delivered_at = p_delivered_at where id = p_so;
end $$;

create or replace function public.void_invoice(p_invoice uuid, p_reason text) returns void
language plpgsql security definer set search_path = public as $$
declare inv public.invoices;
begin
  perform public.require_role('admin');
  if coalesce(trim(p_reason), '') = '' then raise exception 'Voiding an invoice needs a reason'; end if;
  select * into inv from public.invoices where id = p_invoice for update;
  if not found then raise exception 'Invoice not found'; end if;
  if inv.status = 'void' then raise exception 'Invoice is already void'; end if;
  if inv.amount_paid > 0 then
    raise exception 'This invoice has % applied. Move the payment or credit first, or issue a credit note.', inv.amount_paid;
  end if;

  update public.invoices set status = 'void', voided_at = now(), void_reason = p_reason where id = p_invoice;

  if inv.so_id is not null then
    update public.stock_reservations set released_at = now(), release_reason = 'invoice voided'
     where released_at is null and so_line_id in (select id from public.so_lines where so_id = inv.so_id);
    update public.sales_orders set status = 'cancelled' where id = inv.so_id and status = 'open';
  end if;
end $$;

create or replace function public.create_credit_note(p_invoice uuid, p_amount numeric, p_reason text,
  p_is_manual boolean default false, p_manual_reason text default null, p_txn_date date default null)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare inv public.invoices; v_id uuid; v_no text;
begin
  perform public.require_role('admin');
  perform public.check_manual(p_is_manual, p_manual_reason);
  if coalesce(trim(p_reason), '') = '' then raise exception 'A credit note needs a reason'; end if;
  select * into inv from public.invoices where id = p_invoice for update;
  if not found or inv.status = 'void' then raise exception 'Invoice not found or void'; end if;
  if p_amount <= 0 or p_amount > inv.total - inv.amount_paid - inv.credited then
    raise exception 'Credit must be above zero and at most the balance of %', inv.total - inv.amount_paid - inv.credited;
  end if;
  insert into public.credit_notes (invoice_id, customer_id, amount, reason, is_manual, manual_reason, txn_date)
  values (inv.id, inv.customer_id, p_amount, p_reason, coalesce(p_is_manual, false), p_manual_reason,
          coalesce(case when p_is_manual then p_txn_date end, public.today_eat()))
  returning id, cn_no into v_id, v_no;
  perform public.refresh_invoice(inv.id);
  return jsonb_build_object('credit_note_id', v_id, 'cn_no', v_no);
end $$;

-- Admin status override with a reason (cleared by passing null status).
create or replace function public.override_invoice_status(p_invoice uuid, p_status public.invoice_status, p_reason text)
returns void
language plpgsql security definer set search_path = public as $$
begin
  perform public.require_role('admin');
  if p_status is null then
    update public.invoices set status_override_reason = null where id = p_invoice;
    perform public.refresh_invoice(p_invoice);
    return;
  end if;
  if p_status = 'void' then raise exception 'Use void_invoice to void'; end if;
  if coalesce(trim(p_reason), '') = '' then raise exception 'A status override needs a reason'; end if;
  update public.invoices set status = p_status, status_override_reason = p_reason where id = p_invoice;
end $$;

-- Nightly: flip past-due invoices to overdue. Returns the number changed.
create or replace function public.mark_overdue() returns int
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  perform public.require_role('admin');
  update public.invoices set status = 'overdue'
   where status in ('unpaid', 'part_paid') and due_date < public.today_eat() and status_override_reason is null;
  get diagnostics n = row_count;
  return n;
end $$;

-- ---------------------------------------------------------------- views (respect RLS of the caller)
create view public.v_stock with (security_invoker = true) as
select p.id as product_id, p.sku, p.name, p.line, p.unit, p.pack_size, p.low_stock_level, p.active,
       coalesce(m.on_hand, 0) as on_hand,
       coalesce(r.reserved, 0) as reserved,
       coalesce(m.on_hand, 0) - coalesce(r.reserved, 0) as available,
       coalesce(m.on_hand, 0) - coalesce(r.reserved, 0) <= p.low_stock_level as is_low
  from public.products p
  left join (select product_id, sum(qty) as on_hand from public.stock_movements group by product_id) m
         on m.product_id = p.id
  left join (select product_id, sum(qty) as reserved from public.stock_reservations
              where released_at is null group by product_id) r
         on r.product_id = p.id
 where p.type = 'stock';

create view public.v_invoice_balance with (security_invoker = true) as
select i.id, i.invoice_no, i.customer_id, c.customer_no, c.full_name as customer_name, c.phone,
       i.invoice_date, i.due_date, i.total, i.amount_paid, i.credited,
       case when i.status = 'void' then 0 else i.total - i.amount_paid - i.credited end as balance,
       i.status, greatest(public.today_eat() - i.due_date, 0) as days_overdue
  from public.invoices i join public.customers c on c.id = i.customer_id;

create view public.v_customer_balance with (security_invoker = true) as
select c.id as customer_id, c.customer_no, c.full_name, c.phone,
       coalesce(sum(b.balance), 0) as balance,
       coalesce(sum(b.balance) filter (where b.days_overdue > 0), 0) as overdue,
       coalesce((select sum(amount) from public.customer_credits cc where cc.customer_id = c.id), 0) as credit_available
  from public.customers c
  left join public.v_invoice_balance b on b.customer_id = c.id and b.status <> 'void'
 group by c.id;

create view public.v_receivables_ageing with (security_invoker = true) as
select customer_id, customer_no, customer_name,
       sum(balance) filter (where days_overdue = 0)              as not_due,
       sum(balance) filter (where days_overdue between 1 and 7)  as d1_7,
       sum(balance) filter (where days_overdue between 8 and 30) as d8_30,
       sum(balance) filter (where days_overdue > 30)             as d30_plus,
       sum(balance)                                              as total
  from public.v_invoice_balance
 where status <> 'void' and balance > 0
 group by customer_id, customer_no, customer_name;

create view public.v_payables_ageing with (security_invoker = true) as
select s.id as supplier_id, s.name as supplier_name,
       sum(si.total - si.amount_paid) filter (where public.today_eat() <= si.due_date)                as not_due,
       sum(si.total - si.amount_paid) filter (where public.today_eat() - si.due_date between 1 and 30)  as d0_30,
       sum(si.total - si.amount_paid) filter (where public.today_eat() - si.due_date between 31 and 60) as d31_60,
       sum(si.total - si.amount_paid) filter (where public.today_eat() - si.due_date > 60)             as d60_plus,
       sum(si.total - si.amount_paid)                                                                   as total
  from public.supplier_invoices si join public.suppliers s on s.id = si.supplier_id
 where si.status <> 'disputed' and si.total > si.amount_paid
 group by s.id, s.name;

create view public.v_dashboard with (security_invoker = true) as
select
  (select coalesce(sum(total), 0) from public.invoices
    where status <> 'void' and invoice_date >= date_trunc('week', public.today_eat())::date)  as sales_week,
  (select coalesce(sum(total), 0) from public.invoices
    where status <> 'void' and invoice_date >= date_trunc('month', public.today_eat())::date) as sales_month,
  (select coalesce(sum(amount), 0) from public.payments
    where (received_at at time zone 'Africa/Nairobi')::date >= date_trunc('week', public.today_eat())::date)  as cash_week,
  (select coalesce(sum(amount), 0) from public.payments
    where (received_at at time zone 'Africa/Nairobi')::date >= date_trunc('month', public.today_eat())::date) as cash_month,
  (select coalesce(sum(balance), 0) from public.v_invoice_balance where status <> 'void')                        as receivables,
  (select coalesce(sum(balance), 0) from public.v_invoice_balance where status <> 'void' and days_overdue > 0)  as receivables_overdue,
  (select coalesce(sum(total - amount_paid), 0) from public.supplier_invoices where status <> 'disputed')       as owed_to_suppliers,
  (select count(*) from public.v_stock where active and is_low)                                                  as low_stock_count,
  (select count(*) from public.payments where match_status = 'unmatched')                                         as unmatched_payments,
  (select coalesce(jsonb_object_agg(status, n), '{}') from
     (select status, count(*) as n from public.purchase_orders
       where status not in ('closed', 'cancelled') group by status) x)                                           as open_pos;
