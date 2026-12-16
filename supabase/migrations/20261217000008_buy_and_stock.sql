-- Terebra ERP 0008: purchasing screens support, supplier invoice uploads, stock tools, opening balances.

-- ------------------------------------------------------------ purchase orders
-- Create or (while draft) replace a PO and its lines in one transaction. Runs as the caller, so RLS applies.
create or replace function public.save_purchase_order(p jsonb) returns jsonb
language plpgsql set search_path = public as $$
declare
  v_id uuid := nullif(p ->> 'id', '')::uuid;
  v_no text; po public.purchase_orders; l jsonb; pr public.products; mx public.custom_mixes;
  v_manual boolean := coalesce((p ->> 'is_manual')::boolean, false);
  v_reason text := nullif(p ->> 'manual_reason', '');
begin
  perform public.require_role('admin', 'lead');
  perform public.check_manual(v_manual, v_reason);
  if jsonb_array_length(coalesce(p -> 'lines', '[]')) = 0 then raise exception 'Add at least one line'; end if;

  if v_id is null then
    insert into public.purchase_orders (supplier_id, required_date, notes, is_manual, manual_reason, txn_date)
    values ((p ->> 'supplier_id')::uuid, nullif(p ->> 'required_date', '')::date, nullif(p ->> 'notes', ''), v_manual, v_reason,
            case when v_manual then coalesce(nullif(p ->> 'txn_date', '')::date, public.today_eat()) else public.today_eat() end)
    returning id, po_no into v_id, v_no;
  else
    select * into po from public.purchase_orders where id = v_id for update;
    if not found then raise exception 'Purchase order not found'; end if;
    if po.status <> 'draft' then raise exception 'Only a draft PO can be edited (this one is %)', po.status; end if;
    update public.purchase_orders set supplier_id = (p ->> 'supplier_id')::uuid,
           required_date = nullif(p ->> 'required_date', '')::date, notes = nullif(p ->> 'notes', '')
     where id = v_id returning po_no into v_no;
    delete from public.po_lines where po_id = v_id and so_line_id is null;
  end if;

  for l in select * from jsonb_array_elements(p -> 'lines') loop
    continue when nullif(l ->> 'so_line_id', '') is not null;   -- lines linked to sales orders are kept as they are
    if nullif(l ->> 'product_id', '') is not null then
      select * into pr from public.products where id = (l ->> 'product_id')::uuid;
      if not found then raise exception 'Product not found'; end if;
      insert into public.po_lines (po_id, product_id, description, qty, unit_cost)
      values (v_id, pr.id, coalesce(nullif(l ->> 'description', ''), pr.name || coalesce(' (' || pr.pack_size || ')', '')),
              (l ->> 'qty')::numeric, coalesce(nullif(l ->> 'unit_cost', '')::numeric, pr.cost_price, 0));
    elsif nullif(l ->> 'custom_mix_id', '') is not null then
      select * into mx from public.custom_mixes where id = (l ->> 'custom_mix_id')::uuid;
      if not found then raise exception 'Custom mix not found'; end if;
      insert into public.po_lines (po_id, custom_mix_id, description, recipe_text, qty, unit_cost)
      values (v_id, mx.id, coalesce(nullif(l ->> 'description', ''), mx.name), mx.recipe_text,
              (l ->> 'qty')::numeric, coalesce(nullif(l ->> 'unit_cost', '')::numeric, 0));
    else
      raise exception 'Each line needs a product or a custom mix';
    end if;
  end loop;
  return jsonb_build_object('id', v_id, 'po_no', v_no);
end $$;
grant execute on function public.save_purchase_order(jsonb) to authenticated;

-- ------------------------------------------------------------ supplier invoices
-- Raise a supplier invoice against a PO in one transaction (supplier portal, or Admin on their behalf).
create or replace function public.submit_supplier_invoice(p jsonb) returns jsonb
language plpgsql set search_path = public as $$
declare v_id uuid; v_no text; l jsonb; v_manual boolean := coalesce((p ->> 'is_manual')::boolean, false);
begin
  if public.my_role() not in ('admin', 'lead', 'supplier') then
    raise exception 'Permission denied' using errcode = '42501';
  end if;
  if coalesce(trim(p ->> 'supplier_ref'), '') = '' then raise exception 'Enter your invoice number'; end if;
  if jsonb_array_length(coalesce(p -> 'lines', '[]')) = 0 then raise exception 'Invoice at least one line'; end if;

  insert into public.supplier_invoices (po_id, supplier_id, supplier_ref, invoice_date, pdf_url, is_manual, manual_reason)
  select po.id, po.supplier_id, trim(p ->> 'supplier_ref'),
         coalesce(nullif(p ->> 'invoice_date', '')::date, public.today_eat()), nullif(p ->> 'pdf_url', ''),
         v_manual, nullif(p ->> 'manual_reason', '')
    from public.purchase_orders po where po.id = (p ->> 'po_id')::uuid
  returning id, inv_no into v_id, v_no;
  if v_id is null then raise exception 'Purchase order not found'; end if;

  for l in select * from jsonb_array_elements(p -> 'lines') loop
    continue when coalesce((l ->> 'qty')::numeric, 0) <= 0;
    insert into public.supplier_invoice_lines (supplier_invoice_id, po_line_id, description, qty, unit_cost)
    select v_id, pl.id, pl.description, (l ->> 'qty')::numeric, coalesce(nullif(l ->> 'unit_cost', '')::numeric, pl.unit_cost)
      from public.po_lines pl where pl.id = (l ->> 'po_line_id')::uuid;
  end loop;
  if not exists (select 1 from public.supplier_invoice_lines where supplier_invoice_id = v_id) then
    raise exception 'Invoice at least one line with a quantity';
  end if;
  return jsonb_build_object('id', v_id, 'inv_no', v_no);
end $$;
grant execute on function public.submit_supplier_invoice(jsonb) to authenticated;

-- Lines copy from the PO; quantities can only go down, and a PO line cannot be invoiced twice
-- (disputed invoices don't count, so a corrected invoice can replace one).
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
     where sil.po_line_id = pl.id and si.status <> 'disputed' and sil.id is distinct from new.id;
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

-- What Terebra owes each supplier (disputed invoices excluded).
create or replace view public.v_supplier_balance with (security_invoker = true) as
select s.id as supplier_id, s.name,
       coalesce(sum(si.total - si.amount_paid) filter (where si.status <> 'disputed'), 0) as balance,
       coalesce(sum(si.total - si.amount_paid) filter (where si.status <> 'disputed' and si.due_date < public.today_eat()), 0) as overdue,
       count(si.id) filter (where si.status = 'submitted') as awaiting_approval
  from public.suppliers s left join public.supplier_invoices si on si.supplier_id = s.id
 group by s.id, s.name;
grant select on public.v_supplier_balance to authenticated;

-- ------------------------------------------------------------ storage: supplier invoice PDFs
-- Private bucket. Files live under "<supplier_id>/...": a supplier reads and writes only their folder.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('supplier-invoices', 'supplier-invoices', false, 5242880, array['application/pdf', 'image/jpeg', 'image/png'])
on conflict (id) do nothing;

create policy "supplier invoices: read" on storage.objects for select to authenticated
  using (bucket_id = 'supplier-invoices'
         and (public.is_staff() or (storage.foldername(name))[1] = public.my_supplier_id()::text));
create policy "supplier invoices: upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'supplier-invoices'
              and (public.can_write() or (storage.foldername(name))[1] = public.my_supplier_id()::text));

-- ------------------------------------------------------------ stock
create index if not exists stock_movements_product_idx on public.stock_movements (product_id, created_at desc);

-- ------------------------------------------------------------ opening balances (Admin, go-live)
-- kind: customers | invoices | stock | supplier_balances. All rows succeed or none are saved.
-- With p_dry_run the import runs and is then rolled back, so Admin can preview the result.
create or replace function public.import_opening(p_kind text, p_rows jsonb, p_dry_run boolean default true)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  r jsonb; i int := 0; ok int := 0; errs jsonb := '[]'; v_cust uuid; v_sup uuid; v_prod uuid; v_inv uuid;
  v_amount numeric; v_date date; v_due date; result jsonb;
begin
  perform public.require_role('admin');
  if p_kind not in ('customers', 'invoices', 'stock', 'supplier_balances') then raise exception 'Unknown import type %', p_kind; end if;
  if jsonb_typeof(p_rows) <> 'array' or jsonb_array_length(p_rows) = 0 then raise exception 'The file has no rows'; end if;
  if jsonb_array_length(p_rows) > 5000 then raise exception 'Import at most 5,000 rows at a time'; end if;

  begin
    for r in select * from jsonb_array_elements(p_rows) loop
      i := i + 1;
      begin
        if p_kind = 'customers' then
          insert into public.customers (full_name, phone, email, location, type, is_manual, manual_reason)
          values (nullif(trim(r ->> 'full_name'), ''), r ->> 'phone', nullif(trim(r ->> 'email'), ''), nullif(trim(r ->> 'location'), ''),
                  coalesce(nullif(lower(trim(r ->> 'type')), ''), 'individual')::public.customer_type, true, 'Opening import');

        elsif p_kind = 'invoices' then
          select id into v_cust from public.customers
           where customer_no = upper(trim(r ->> 'customer')) or phone = public.normalize_phone(r ->> 'customer') limit 1;
          if v_cust is null then raise exception 'customer "%" not found (use customer number or phone)', r ->> 'customer'; end if;
          v_amount := (r ->> 'amount')::numeric;
          if coalesce(v_amount, 0) <= 0 then raise exception 'amount must be more than 0'; end if;
          v_date := coalesce(nullif(r ->> 'invoice_date', '')::date, public.today_eat());
          v_due := coalesce(nullif(r ->> 'due_date', '')::date, v_date + 7);
          insert into public.invoices (customer_id, invoice_date, due_date, subtotal, total, is_manual, manual_reason, txn_date)
          values (v_cust, v_date, v_due, v_amount, v_amount, true,
                  'Opening balance' || coalesce(': ' || nullif(trim(r ->> 'reference'), ''), ''), v_date)
          returning id into v_inv;
          perform public.refresh_invoice(v_inv);

        elsif p_kind = 'stock' then
          select id into v_prod from public.products where sku = upper(trim(r ->> 'sku')) and type = 'stock';
          if v_prod is null then raise exception 'stock product with SKU "%" not found', r ->> 'sku'; end if;
          if coalesce((r ->> 'qty')::numeric, 0) = 0 then raise exception 'qty must not be 0'; end if;
          insert into public.stock_movements (product_id, qty, type, reason, is_manual, manual_reason)
          values (v_prod, (r ->> 'qty')::numeric, 'opening', 'Opening stock', true, 'Opening import');

        else -- supplier_balances
          select id into v_sup from public.suppliers where lower(name) = lower(trim(r ->> 'supplier')) limit 1;
          if v_sup is null then raise exception 'supplier "%" not found', r ->> 'supplier'; end if;
          v_amount := (r ->> 'amount')::numeric;
          if coalesce(v_amount, 0) <= 0 then raise exception 'amount must be more than 0'; end if;
          v_date := coalesce(nullif(r ->> 'invoice_date', '')::date, public.today_eat());
          insert into public.supplier_invoices (supplier_id, supplier_ref, invoice_date, due_date, total, status,
                                                approved_at, approved_by, is_manual, manual_reason, txn_date)
          values (v_sup, nullif(trim(r ->> 'supplier_ref'), ''), v_date, nullif(r ->> 'due_date', '')::date, v_amount, 'approved',
                  now(), auth.uid(), true, 'Opening balance', v_date);
        end if;
        ok := ok + 1;
      exception when others then
        errs := errs || jsonb_build_object('row', i, 'error', sqlerrm);
      end;
    end loop;

    result := jsonb_build_object('rows', i, 'ok', ok, 'errors', errs, 'saved', false);
    if jsonb_array_length(errs) > 0 or p_dry_run then
      raise exception using errcode = 'P0001', message = 'rollback-import';
    end if;
    result := result || jsonb_build_object('saved', true);
  exception when sqlstate 'P0001' then
    if sqlerrm <> 'rollback-import' then raise; end if;
  end;
  return result;
end $$;
revoke execute on function public.import_opening(text, jsonb, boolean) from public, anon;
grant execute on function public.import_opening(text, jsonb, boolean) to authenticated;
