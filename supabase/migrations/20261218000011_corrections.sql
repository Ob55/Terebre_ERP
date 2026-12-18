-- Terebra ERP 0011: correction buttons. Every one is Admin (or Lead where stated), needs a reason,
-- and leaves the original rows in place (audit-logged), so the books always add up.

-- ------------------------------------------------------------ columns
alter table public.payments add column if not exists voided_at timestamptz;
alter table public.payments add column if not exists void_reason text;
alter table public.supplier_invoices add column if not exists voided_at timestamptz;
alter table public.supplier_invoices add column if not exists void_reason text;
alter table public.goods_received add column if not exists reversed_at timestamptz;
alter table public.goods_received add column if not exists reverse_reason text;
alter table public.goods_received add column if not exists reversed_lines jsonb;  -- what was received, kept for the record
alter table public.sales_orders add column if not exists cancel_reason text;

-- ------------------------------------------------------------ payments: void
-- Unmatches it first (same rules as unmatch_payment), then takes it out of every total.
-- The M-Pesa code is released so the correct payment can be recorded with it.
create or replace function public.void_payment(p_payment uuid, p_reason text) returns void
language plpgsql security definer set search_path = public as $$
declare pay public.payments;
begin
  perform public.require_role('admin');
  if coalesce(trim(p_reason), '') = '' then raise exception 'Voiding a payment needs a reason'; end if;
  select * into pay from public.payments where id = p_payment for update;
  if not found then raise exception 'Payment not found'; end if;
  if pay.match_status = 'void' then raise exception 'This payment is already void'; end if;
  if pay.match_status <> 'unmatched' then
    perform public.unmatch_payment(p_payment, 'voided: ' || p_reason);
  end if;
  update public.payments set match_status = 'void', voided_at = now(),
         void_reason = p_reason || coalesce(' (M-Pesa code ' || mpesa_trans_id || ')', ''),
         mpesa_trans_id = null
   where id = p_payment;
end $$;
grant execute on function public.void_payment(uuid, text) to authenticated;

-- A void payment can never be allocated again.
create or replace function public.payment_not_void() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.payment_id is not null and exists (select 1 from public.payments where id = new.payment_id and match_status = 'void') then
    raise exception 'This payment is void';
  end if;
  return new;
end $$;
create trigger payment_not_void before insert on public.payment_allocations
  for each row execute function public.payment_not_void();
create trigger payment_not_void before insert on public.customer_credits
  for each row execute function public.payment_not_void();

-- ------------------------------------------------------------ credit notes: also on paid invoices
-- Up to (total - already credited). Whatever goes beyond the open balance is taken back off the
-- payments on this invoice and kept as customer credit, so the balance never goes below zero.
create or replace function public.create_credit_note(p_invoice uuid, p_amount numeric, p_reason text,
  p_is_manual boolean default false, p_manual_reason text default null, p_txn_date date default null)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare inv public.invoices; v_id uuid; v_no text; v_excess numeric; v_take numeric; r record;
begin
  perform public.require_role('admin');
  perform public.check_manual(p_is_manual, p_manual_reason);
  if coalesce(trim(p_reason), '') = '' then raise exception 'A credit note needs a reason'; end if;
  select * into inv from public.invoices where id = p_invoice for update;
  if not found or inv.status = 'void' then raise exception 'Invoice not found or void'; end if;
  if p_amount <= 0 or p_amount > inv.total - inv.credited then
    raise exception 'Credit must be above zero and at most % (the invoice total less earlier credit notes)', inv.total - inv.credited;
  end if;
  perform 1 from public.customers where id = inv.customer_id for update;

  v_excess := p_amount - greatest(inv.total - inv.amount_paid - inv.credited, 0);
  -- 1. Money paid in: move it from this invoice to the customer's credit.
  for r in select * from public.payment_allocations where invoice_id = inv.id order by created_at desc loop
    exit when v_excess <= 0;
    v_take := least(v_excess, r.amount);
    if v_take = r.amount then delete from public.payment_allocations where id = r.id;
    else update public.payment_allocations set amount = amount - v_take where id = r.id; end if;
    insert into public.customer_credits (customer_id, amount, payment_id, note)
    values (inv.customer_id, v_take, r.payment_id, 'Credit note on ' || inv.invoice_no || ': payment moved to credit');
    update public.payments set match_status = case when exists (select 1 from public.payment_allocations where payment_id = r.payment_id)
                                                  then 'matched' else 'credit' end::public.match_status
     where id = r.payment_id;
    v_excess := v_excess - v_take;
  end loop;
  -- 2. Credit that was applied to this invoice: give it back.
  for r in select * from public.customer_credits where invoice_id = inv.id and amount < 0 order by created_at desc loop
    exit when v_excess <= 0;
    v_take := least(v_excess, -r.amount);
    if v_take = -r.amount then delete from public.customer_credits where id = r.id;
    else update public.customer_credits set amount = amount + v_take where id = r.id; end if;
    v_excess := v_excess - v_take;
  end loop;

  insert into public.credit_notes (invoice_id, customer_id, amount, reason, is_manual, manual_reason, txn_date)
  values (inv.id, inv.customer_id, p_amount, p_reason, coalesce(p_is_manual, false), p_manual_reason,
          coalesce(case when p_is_manual then p_txn_date end, public.today_eat()))
  returning id, cn_no into v_id, v_no;
  perform public.refresh_invoice(inv.id);
  return jsonb_build_object('credit_note_id', v_id, 'cn_no', v_no);
end $$;

-- ------------------------------------------------------------ sales orders: cancel before delivery
-- Admin or Lead. Voids the invoice (number stays used) and releases the reserved stock.
create or replace function public.cancel_sales_order(p_so uuid, p_reason text) returns void
language plpgsql security definer set search_path = public as $$
declare so public.sales_orders; inv public.invoices;
begin
  perform public.require_role('admin', 'lead');
  if coalesce(trim(p_reason), '') = '' then raise exception 'Cancelling an order needs a reason'; end if;
  select * into so from public.sales_orders where id = p_so for update;
  if not found then raise exception 'Sales order not found'; end if;
  if so.status <> 'open' then raise exception 'Only an open (not yet delivered) order can be cancelled; this one is %', so.status; end if;
  select * into inv from public.invoices where so_id = p_so and status <> 'void' for update;
  if found and inv.amount_paid > 0 then
    raise exception 'The invoice has % paid. Unmatch or move the payment first, or issue a credit note.', inv.amount_paid;
  end if;
  if found then
    perform set_config('app.cancelling_order', 'on', true);  -- lets a Lead past invoice_update_guard for this void only
    update public.invoices set status = 'void', voided_at = now(), void_reason = 'Order cancelled: ' || p_reason where id = inv.id;
    perform set_config('app.cancelling_order', 'off', true);
  end if;
  update public.stock_reservations set released_at = now(), release_reason = 'order cancelled'
   where released_at is null and so_line_id in (select id from public.so_lines where so_id = p_so);
  update public.sales_orders set status = 'cancelled', cancel_reason = p_reason where id = p_so;
end $$;
grant execute on function public.cancel_sales_order(uuid, text) to authenticated;

-- Same guard as 0004, plus the cancel_sales_order exception.
create or replace function public.invoice_update_guard() returns trigger
language plpgsql as $$
begin
  if public.is_admin() or public.is_trusted() then return new; end if;
  if new.status = 'void' and old.status <> 'void' and coalesce(current_setting('app.cancelling_order', true), '') <> 'on' then
    raise exception 'Only Admin can void an invoice' using errcode = '42501';
  end if;
  if new.status_override_reason is distinct from old.status_override_reason
     or new.total is distinct from old.total or new.customer_id is distinct from old.customer_id then
    raise exception 'Only Admin can change an invoice''s total, customer or status override' using errcode = '42501';
  end if;
  return new;
end $$;

-- ------------------------------------------------------------ goods received: reverse
-- Takes the stock back out, reopens the PO lines. Not allowed once the supplier has invoiced
-- more than would remain received (void or dispute that invoice first), or the PO is closed.
create or replace function public.reverse_grn(p_grn uuid, p_reason text) returns void
language plpgsql security definer set search_path = public as $$
declare g public.goods_received; po public.purchase_orders; r record;
begin
  perform public.require_role('admin');
  if coalesce(trim(p_reason), '') = '' then raise exception 'Reversing goods received needs a reason'; end if;
  select * into g from public.goods_received where id = p_grn for update;
  if not found then raise exception 'Goods received note not found'; end if;
  if g.reversed_at is not null then raise exception 'This GRN is already reversed'; end if;
  select * into po from public.purchase_orders where id = g.po_id for update;
  if po.status in ('closed', 'cancelled') then raise exception 'The PO is %; it cannot be changed', po.status; end if;

  for r in
    select gl.po_line_id, pl.description, gl.qty,
           coalesce((select sum(x.qty) from public.grn_lines x where x.po_line_id = gl.po_line_id), 0) as received,
           coalesce((select sum(sil.qty) from public.supplier_invoice_lines sil
                       join public.supplier_invoices si on si.id = sil.supplier_invoice_id
                      where sil.po_line_id = gl.po_line_id and si.status not in ('disputed', 'void')), 0) as invoiced
      from public.grn_lines gl join public.po_lines pl on pl.id = gl.po_line_id
     where gl.grn_id = p_grn
  loop
    if r.invoiced > r.received - r.qty then
      raise exception 'The supplier has invoiced % of "%"; after this reversal only % would be received. Void or dispute that supplier invoice first.',
        r.invoiced, r.description, r.received - r.qty;
    end if;
  end loop;

  insert into public.stock_movements (product_id, qty, type, reason, ref_table, ref_id)
  select pl.product_id, -gl.qty, 'reversal', 'GRN ' || g.grn_no || ' reversed: ' || p_reason, 'goods_received', g.id
    from public.grn_lines gl join public.po_lines pl on pl.id = gl.po_line_id
    join public.products pr on pr.id = pl.product_id
   where gl.grn_id = p_grn and pr.type = 'stock';

  update public.goods_received set reversed_at = now(), reverse_reason = p_reason,
         reversed_lines = (select jsonb_agg(jsonb_build_object('po_line_id', gl.po_line_id, 'description', pl.description, 'qty', gl.qty))
                             from public.grn_lines gl join public.po_lines pl on pl.id = gl.po_line_id where gl.grn_id = p_grn)
   where id = p_grn;
  delete from public.grn_lines where grn_id = p_grn;

  if po.status = 'received' then
    update public.purchase_orders set status = 'accepted' where id = po.id;
  end if;
end $$;
grant execute on function public.reverse_grn(uuid, text) to authenticated;

-- ------------------------------------------------------------ supplier invoices: void
create or replace function public.void_supplier_invoice(p_id uuid, p_reason text) returns void
language plpgsql security definer set search_path = public as $$
declare si public.supplier_invoices;
begin
  perform public.require_role('admin');
  if coalesce(trim(p_reason), '') = '' then raise exception 'Voiding a supplier invoice needs a reason'; end if;
  select * into si from public.supplier_invoices where id = p_id for update;
  if not found then raise exception 'Supplier invoice not found'; end if;
  if si.status = 'void' then raise exception 'This supplier invoice is already void'; end if;
  if si.amount_paid > 0 then raise exception 'Payments of % are recorded against it, so it cannot be voided', si.amount_paid; end if;
  update public.supplier_invoices set status = 'void', voided_at = now(), void_reason = p_reason where id = p_id;
end $$;
grant execute on function public.void_supplier_invoice(uuid, text) to authenticated;

create or replace function public.supplier_payment_before() returns trigger
language plpgsql security definer set search_path = public as $$
declare si public.supplier_invoices;
begin
  select * into si from public.supplier_invoices where id = new.supplier_invoice_id for update;
  if not found then raise exception 'Supplier invoice not found'; end if;
  if si.status = 'void' then raise exception 'This supplier invoice is void'; end if;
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

-- Approve/dispute must not touch a void invoice.
create or replace function public.set_supplier_invoice_status(p_id uuid, p_status public.si_status, p_reason text default null)
returns public.supplier_invoices
language plpgsql security definer set search_path = public as $$
declare si public.supplier_invoices;
begin
  perform public.require_role('admin', 'lead');
  select * into si from public.supplier_invoices where id = p_id for update;
  if not found then raise exception 'Supplier invoice not found'; end if;
  if si.status = 'void' then raise exception 'This supplier invoice is void'; end if;

  if p_status = 'approved' then
    if si.status not in ('submitted', 'disputed') then
      raise exception 'Only a submitted or disputed invoice can be approved (this one is %)', si.status;
    end if;
    if si.po_id is not null and not exists (select 1 from public.goods_received where po_id = si.po_id and reversed_at is null)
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
    raise exception 'Paid and part paid follow from recorded payments; use void_supplier_invoice to void';
  end if;
  return si;
end $$;

-- Invoiced quantity per PO line: void invoices no longer count either.
create or replace function public.supplier_invoice_line_before() returns trigger
language plpgsql security definer set search_path = public as $$
declare pl public.po_lines; v_prev numeric;
begin
  if new.po_line_id is not null then
    select * into pl from public.po_lines where id = new.po_line_id;
    if pl.po_id is distinct from (select po_id from public.supplier_invoices where id = new.supplier_invoice_id) then
      raise exception 'Invoice line must come from the same PO';
    end if;
    select coalesce(sum(sil.qty), 0) into v_prev
      from public.supplier_invoice_lines sil join public.supplier_invoices si on si.id = sil.supplier_invoice_id
     where sil.po_line_id = pl.id and si.status not in ('disputed', 'void') and sil.id is distinct from new.id;
    if v_prev + new.qty > pl.qty then
      raise exception 'Invoiced quantity for "%" cannot exceed the % ordered (% already invoiced)', pl.description, pl.qty, v_prev;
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

-- ------------------------------------------------------------ views: leave void rows out of totals
create or replace view public.v_supplier_balance with (security_invoker = true) as
select s.id as supplier_id, s.name,
       coalesce(sum(si.total - si.amount_paid) filter (where si.status not in ('disputed', 'void')), 0) as balance,
       coalesce(sum(si.total - si.amount_paid) filter (where si.status not in ('disputed', 'void') and si.due_date < public.today_eat()), 0) as overdue,
       count(si.id) filter (where si.status = 'submitted') as awaiting_approval
  from public.suppliers s left join public.supplier_invoices si on si.supplier_id = s.id
 group by s.id, s.name;

create or replace view public.v_payables_ageing with (security_invoker = true) as
select s.id as supplier_id, s.name as supplier_name,
       sum(si.total - si.amount_paid) filter (where public.today_eat() <= si.due_date)                as not_due,
       sum(si.total - si.amount_paid) filter (where public.today_eat() - si.due_date between 1 and 30)  as d0_30,
       sum(si.total - si.amount_paid) filter (where public.today_eat() - si.due_date between 31 and 60) as d31_60,
       sum(si.total - si.amount_paid) filter (where public.today_eat() - si.due_date > 60)             as d60_plus,
       sum(si.total - si.amount_paid)                                                                   as total
  from public.supplier_invoices si join public.suppliers s on s.id = si.supplier_id
 where si.status not in ('disputed', 'void') and si.total > si.amount_paid
 group by s.id, s.name;

create or replace view public.v_dashboard with (security_invoker = true) as
select
  (select coalesce(sum(total), 0) from public.invoices
    where status <> 'void' and invoice_date >= date_trunc('week', public.today_eat())::date)  as sales_week,
  (select coalesce(sum(total), 0) from public.invoices
    where status <> 'void' and invoice_date >= date_trunc('month', public.today_eat())::date) as sales_month,
  (select coalesce(sum(amount), 0) from public.payments
    where match_status <> 'void' and (received_at at time zone 'Africa/Nairobi')::date >= date_trunc('week', public.today_eat())::date)  as cash_week,
  (select coalesce(sum(amount), 0) from public.payments
    where match_status <> 'void' and (received_at at time zone 'Africa/Nairobi')::date >= date_trunc('month', public.today_eat())::date) as cash_month,
  (select coalesce(sum(balance), 0) from public.v_invoice_balance where status <> 'void')                        as receivables,
  (select coalesce(sum(balance), 0) from public.v_invoice_balance where status <> 'void' and days_overdue > 0)  as receivables_overdue,
  (select coalesce(sum(total - amount_paid), 0) from public.supplier_invoices where status not in ('disputed', 'void')) as owed_to_suppliers,
  (select count(*) from public.v_stock where active and is_low)                                                  as low_stock_count,
  (select count(*) from public.payments where match_status = 'unmatched')                                         as unmatched_payments,
  (select coalesce(jsonb_object_agg(status, n), '{}') from
     (select status, count(*) as n from public.purchase_orders
       where status not in ('closed', 'cancelled') group by status) x)                                           as open_pos;

-- ------------------------------------------------------------ storage: company logo (public, Admin uploads)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('branding', 'branding', true, 1048576, array['image/png', 'image/jpeg'])
on conflict (id) do nothing;
create policy "branding: admin upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'branding' and public.is_admin());
create policy "branding: admin update" on storage.objects for update to authenticated
  using (bucket_id = 'branding' and public.is_admin());
create policy "branding: admin delete" on storage.objects for delete to authenticated
  using (bucket_id = 'branding' and public.is_admin());

-- ------------------------------------------------------------ matching by customer number: spread over open invoices
-- A payment with the customer number (or phone) as account pays their oldest open invoice, then any
-- remainder (held as credit by apply_payment) is applied to the next oldest, and so on.
create or replace function public.match_payment(p_payment uuid) returns public.match_status
language plpgsql security definer set search_path = public as $$
declare pay public.payments; v_ref text; v_inv uuid; v_cust uuid; r record;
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
      if v_inv is not null then
        for r in select id from public.invoices
                  where customer_id = v_cust and id <> v_inv and status in ('unpaid', 'part_paid', 'overdue')
                  order by invoice_date, created_at loop
          exit when public.apply_customer_credit(r.id) = 0;
        end loop;
      end if;
      return (select match_status from public.payments where id = p_payment);
    end if;
  end if;

  perform public.notify_staff('Unmatched payment ' || coalesce(pay.mpesa_trans_id, pay.reference, ''),
                              'KES ' || pay.amount || ' from ' || coalesce(pay.payer_name, pay.msisdn, 'unknown')
                              || ', reference "' || coalesce(pay.bill_ref, '') || '"', '/payments?tab=unmatched');
  return 'unmatched';
end $$;
