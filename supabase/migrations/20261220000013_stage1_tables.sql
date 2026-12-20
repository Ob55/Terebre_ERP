-- Terebra ERP 0013: Stage 1 Foundations — new tables and settings expansion.
-- Adds: quotations, quote_lines, delivery_notes, dn_lines, receipts, receipt_lines.
-- Expands: settings (company profile, banking, brand assets), sales_orders (quote_id).
-- Registers: QT, DN, RCT doc kinds.

-- ---------------------------------------------------------------- settings expansion
alter table public.settings add column if not exists physical_address text;
alter table public.settings add column if not exists postal_address text;
alter table public.settings add column if not exists website text default 'www.terebra.africa';
alter table public.settings add column if not exists company_reg text;
alter table public.settings add column if not exists tax_status_line text default 'Not registered for VAT. No VAT charged.';
alter table public.settings add column if not exists bank_name text;
alter table public.settings add column if not exists bank_branch text;
alter table public.settings add column if not exists account_name text;
alter table public.settings add column if not exists account_number text;
alter table public.settings add column if not exists swift_code text;
alter table public.settings add column if not exists mpesa_account_no text;
alter table public.settings add column if not exists quote_validity_days int not null default 30;
alter table public.settings add column if not exists signature_url text;
alter table public.settings add column if not exists stamp_url text;
alter table public.settings add column if not exists brand_color text default '#94D769';

-- Migrate existing address to postal_address if postal_address is null.
update public.settings set postal_address = address where postal_address is null and address is not null;

-- ---------------------------------------------------------------- quotations
create table public.quotations (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid(),
  updated_at timestamptz not null default now(),
  quote_no text not null unique,
  customer_id uuid not null references public.customers(id),
  prepared_by uuid references public.profiles(id),
  quote_date date not null default public.today_eat(),
  valid_until date not null,
  status text not null default 'draft'
    check (status in ('draft', 'sent', 'accepted', 'expired', 'cancelled')),
  subtotal numeric(12,2) not null default 0,
  discount numeric(12,2) not null default 0,
  delivery_fee numeric(12,2) not null default 0,
  total numeric(12,2) not null default 0,
  notes text,
  accepted_at timestamptz,
  so_id uuid references public.sales_orders(id),
  is_manual boolean not null default false,
  manual_reason text,
  txn_date date
);

create table public.quote_lines (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid(),
  quote_id uuid not null references public.quotations(id) on delete cascade,
  line_no int not null default 1,
  product_id uuid references public.products(id),
  custom_mix_id uuid references public.custom_mixes(id),
  description text not null,
  unit text not null default 'unit',
  qty numeric(12,3) not null check (qty > 0),
  unit_price numeric(12,2) not null check (unit_price >= 0),
  discount numeric(12,2) not null default 0 check (discount >= 0),
  line_total numeric(12,2) generated always as (round(qty * unit_price, 2) - discount) stored
);

create index idx_quotations_customer on public.quotations(customer_id);
create index idx_quotations_status on public.quotations(status) where status in ('draft', 'sent');
create index idx_quote_lines_quote on public.quote_lines(quote_id);

-- Link sales orders back to their source quotation.
alter table public.sales_orders add column if not exists quote_id uuid references public.quotations(id);

-- ---------------------------------------------------------------- delivery notes
create table public.delivery_notes (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid(),
  updated_at timestamptz not null default now(),
  dn_no text not null unique,
  so_id uuid not null references public.sales_orders(id),
  invoice_id uuid references public.invoices(id),
  customer_id uuid not null references public.customers(id),
  delivery_date date not null default public.today_eat(),
  delivery_address text,
  delivered_by text,
  status text not null default 'dispatched'
    check (status in ('dispatched', 'delivered', 'partial')),
  notes text,
  received_at timestamptz,
  received_by_name text,
  is_manual boolean not null default false,
  manual_reason text,
  txn_date date
);

create table public.dn_lines (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid(),
  dn_id uuid not null references public.delivery_notes(id) on delete cascade,
  so_line_id uuid not null references public.so_lines(id),
  description text not null,
  unit text not null default 'unit',
  ordered numeric(12,3) not null check (ordered > 0),
  delivered numeric(12,3) not null check (delivered >= 0)
);

create index idx_dn_so on public.delivery_notes(so_id);
create index idx_dn_customer on public.delivery_notes(customer_id);
create index idx_dn_lines_dn on public.dn_lines(dn_id);
create index idx_dn_lines_so_line on public.dn_lines(so_line_id);

-- ---------------------------------------------------------------- receipts
create table public.receipts (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid(),
  receipt_no text not null unique,
  payment_id uuid not null references public.payments(id),
  customer_id uuid not null references public.customers(id),
  receipt_date date not null default public.today_eat(),
  total_received numeric(12,2) not null check (total_received > 0),
  method text,
  transaction_ref text,
  issued_by uuid references public.profiles(id)
);

create table public.receipt_lines (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  receipt_id uuid not null references public.receipts(id) on delete cascade,
  invoice_id uuid not null references public.invoices(id),
  invoice_no text not null,
  invoice_total numeric(12,2) not null,
  this_payment numeric(12,2) not null check (this_payment > 0),
  balance numeric(12,2) not null
);

create index idx_receipts_payment on public.receipts(payment_id);
create index idx_receipts_customer on public.receipts(customer_id);
create index idx_receipt_lines_receipt on public.receipt_lines(receipt_id);
create index idx_receipt_lines_invoice on public.receipt_lines(invoice_id);

-- ---------------------------------------------------------------- doc kinds
insert into public.doc_kinds (kind, prefix, per_year, pad) values
  ('quotation',      'QT',  true, 4),
  ('delivery_note',  'DN',  true, 4),
  ('receipt',        'RCT', true, 4)
on conflict (kind) do nothing;

alter table public.quotations alter column quote_no set default public.next_doc_no('quotation');
alter table public.delivery_notes alter column dn_no set default public.next_doc_no('delivery_note');
alter table public.receipts alter column receipt_no set default public.next_doc_no('receipt');

-- ---------------------------------------------------------------- updated_at triggers (same pattern as core.sql)
create trigger touch_updated_at before update on public.quotations
  for each row execute function public.touch_updated_at();
create trigger touch_updated_at before update on public.delivery_notes
  for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------- quotation totals refresh
create or replace function public.refresh_quote_total() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_qt uuid := coalesce(new.quote_id, old.quote_id);
begin
  update public.quotations set
    subtotal = coalesce((select sum(line_total) from public.quote_lines where quote_id = v_qt), 0),
    total = coalesce((select sum(line_total) from public.quote_lines where quote_id = v_qt), 0)
           - discount + delivery_fee
  where id = v_qt;
  return null;
end $$;

create trigger refresh_quote_total after insert or update or delete on public.quote_lines
  for each row execute function public.refresh_quote_total();

-- ---------------------------------------------------------------- quotation expiry (called from daily cron)
create or replace function public.expire_quotations() returns int
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  update public.quotations set status = 'expired'
   where status = 'sent' and valid_until < public.today_eat();
  get diagnostics n = row_count;
  return n;
end $$;

-- ---------------------------------------------------------------- delivery note creation
create or replace function public.create_delivery_note(p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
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
     where so_line_id = sol.id and released_at is null
     limit 1;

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
end $$;

-- ---------------------------------------------------------------- receipt creation
create or replace function public.create_receipt(p_payment uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  pay public.payments;
  v_rcpt uuid; v_rcpt_no text;
  alloc record;
  v_customer uuid;
begin
  select * into pay from public.payments where id = p_payment;
  if not found then raise exception 'Payment not found'; end if;

  -- Skip if a receipt already exists for this payment.
  if exists (select 1 from public.receipts where payment_id = p_payment) then
    select id, receipt_no into v_rcpt, v_rcpt_no from public.receipts where payment_id = p_payment;
    return jsonb_build_object('receipt_id', v_rcpt, 'receipt_no', v_rcpt_no);
  end if;

  v_customer := pay.customer_id;
  if v_customer is null then
    select customer_id into v_customer from public.payment_allocations
     where payment_id = p_payment limit 1;
  end if;
  if v_customer is null then return null; end if;

  insert into public.receipts (payment_id, customer_id, receipt_date, total_received, method, transaction_ref, issued_by)
  values (
    p_payment, v_customer, public.today_eat(), pay.amount,
    pay.method::text,
    coalesce(pay.mpesa_trans_id, pay.reference),
    auth.uid()
  ) returning id, receipt_no into v_rcpt, v_rcpt_no;

  for alloc in
    select pa.invoice_id, i.invoice_no, i.total as invoice_total, pa.amount,
           i.total - i.amount_paid - i.credited as balance
      from public.payment_allocations pa
      join public.invoices i on i.id = pa.invoice_id
     where pa.payment_id = p_payment
     order by i.invoice_date
  loop
    insert into public.receipt_lines (receipt_id, invoice_id, invoice_no, invoice_total, this_payment, balance)
    values (v_rcpt, alloc.invoice_id, alloc.invoice_no, alloc.invoice_total, alloc.amount, alloc.balance);
  end loop;

  return jsonb_build_object('receipt_id', v_rcpt, 'receipt_no', v_rcpt_no);
end $$;

-- ---------------------------------------------------------------- global search helper
create or replace function public.global_search(p_query text, p_limit int default 10)
returns table (
  record_type text, record_id uuid, record_no text,
  title text, subtitle text, status text, record_date date
)
language plpgsql stable security definer set search_path = public as $$
declare q text := '%' || lower(trim(p_query)) || '%';
begin
  if length(trim(p_query)) < 2 then return; end if;

  return query
  -- Customers
  select 'customer'::text, c.id, c.customer_no, c.full_name,
         coalesce(c.phone, c.email, ''), ''::text, c.created_at::date
    from public.customers c
   where lower(c.full_name) like q or lower(c.customer_no) like q
         or public.normalize_phone(c.phone) like '%' || regexp_replace(trim(p_query), '[^0-9]', '', 'g') || '%'
   limit p_limit

  union all
  -- Quotations
  select 'quotation', qt.id, qt.quote_no,
         (select cu.full_name from public.customers cu where cu.id = qt.customer_id),
         '', qt.status, qt.quote_date
    from public.quotations qt
   where lower(qt.quote_no) like q
   limit p_limit

  union all
  -- Sales orders
  select 'sales_order', so.id, so.so_no,
         (select cu.full_name from public.customers cu where cu.id = so.customer_id),
         '', so.status::text, so.created_at::date
    from public.sales_orders so
   where lower(so.so_no) like q
   limit p_limit

  union all
  -- Invoices
  select 'invoice', i.id, i.invoice_no,
         (select cu.full_name from public.customers cu where cu.id = i.customer_id),
         '', i.status::text, i.invoice_date
    from public.invoices i
   where lower(i.invoice_no) like q
   limit p_limit

  union all
  -- Delivery notes
  select 'delivery_note', dn.id, dn.dn_no,
         (select cu.full_name from public.customers cu where cu.id = dn.customer_id),
         '', dn.status, dn.delivery_date
    from public.delivery_notes dn
   where lower(dn.dn_no) like q
   limit p_limit

  union all
  -- Receipts
  select 'receipt', r.id, r.receipt_no,
         (select cu.full_name from public.customers cu where cu.id = r.customer_id),
         coalesce(r.transaction_ref, ''), ''::text, r.receipt_date
    from public.receipts r
   where lower(r.receipt_no) like q or lower(coalesce(r.transaction_ref, '')) like q
   limit p_limit

  union all
  -- Payments (by M-Pesa code or reference)
  select 'payment', p.id, coalesce(p.mpesa_trans_id, p.reference, ''),
         coalesce(p.payer_name, ''), '', p.match_status::text,
         (p.received_at at time zone 'Africa/Nairobi')::date
    from public.payments p
   where lower(coalesce(p.mpesa_trans_id, '')) like q
         or lower(coalesce(p.reference, '')) like q
         or lower(coalesce(p.bill_ref, '')) like q
   limit p_limit

  union all
  -- Purchase orders
  select 'purchase_order', po.id, po.po_no,
         (select s.name from public.suppliers s where s.id = po.supplier_id),
         '', po.status::text, po.created_at::date
    from public.purchase_orders po
   where lower(po.po_no) like q
   limit p_limit

  union all
  -- Supplier invoices
  select 'supplier_invoice', si.id, si.inv_no,
         (select s.name from public.suppliers s where s.id = si.supplier_id),
         coalesce(si.supplier_ref, ''), si.status::text, si.invoice_date
    from public.supplier_invoices si
   where lower(si.inv_no) like q or lower(coalesce(si.supplier_ref, '')) like q
   limit p_limit

  union all
  -- Credit notes
  select 'credit_note', cn.id, cn.cn_no,
         (select cu.full_name from public.customers cu where cu.id = cn.customer_id),
         cn.reason, ''::text, cn.created_at::date
    from public.credit_notes cn
   where lower(cn.cn_no) like q
   limit p_limit;
end $$;
