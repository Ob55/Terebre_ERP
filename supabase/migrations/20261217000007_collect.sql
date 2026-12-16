-- Terebra ERP 0007: payments and collections hardening.

-- Payments: Lead records them; allocation happens only through apply_payment()/match_payment().
drop policy if exists staff_update on public.payments;
drop policy if exists staff_insert on public.payment_allocations;
drop policy if exists staff_update on public.payment_allocations;
drop policy if exists staff_insert on public.customer_credits;
drop policy if exists staff_update on public.customer_credits;
create policy admin_update on public.payments for update to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy admin_write on public.payment_allocations for insert to authenticated with check (public.is_admin());
create policy admin_write on public.customer_credits for insert to authenticated with check (public.is_admin());

create index if not exists payments_received_idx on public.payments (received_at desc);

-- Normalise M-Pesa codes; SOP rules for manual payments.
create or replace function public.payment_guard() returns trigger
language plpgsql as $$
begin
  new.mpesa_trans_id := nullif(upper(regexp_replace(coalesce(new.mpesa_trans_id, ''), '\s', '', 'g')), '');
  new.bill_ref := nullif(trim(new.bill_ref), '');
  if new.source = 'manual' then
    if new.method = 'mpesa' and (new.mpesa_trans_id is null or new.mpesa_trans_id !~ '^[A-Z0-9]{10}$') then
      raise exception 'Enter the 10-character M-Pesa transaction code, e.g. QK12ABC3DE';
    end if;
    if new.method <> 'mpesa' and coalesce(trim(new.reference), '') = '' then
      raise exception 'A % payment needs a reference (bank slip, receipt number)', new.method;
    end if;
    -- SOP: cash is not accepted; exceptions need Admin.
    if new.method = 'cash' and not (public.is_admin() or public.is_trusted()) then
      raise exception 'Cash payments need Admin approval' using errcode = '42501';
    end if;
  end if;
  return new;
end $$;

create trigger payment_guard before insert on public.payments
  for each row execute function public.payment_guard();

-- Admin: undo a wrong match. Only possible while any credit it created is still unused.
create or replace function public.unmatch_payment(p_payment uuid, p_reason text) returns void
language plpgsql security definer set search_path = public as $$
declare pay public.payments; v_credit numeric; v_avail numeric; inv uuid;
begin
  perform public.require_role('admin');
  if coalesce(trim(p_reason), '') = '' then raise exception 'Unmatching needs a reason'; end if;
  select * into pay from public.payments where id = p_payment for update;
  if not found then raise exception 'Payment not found'; end if;
  if pay.match_status = 'unmatched' then raise exception 'Payment is not matched'; end if;

  select coalesce(sum(amount), 0) into v_credit from public.customer_credits where payment_id = p_payment and amount > 0;
  if v_credit > 0 then
    select coalesce(sum(amount), 0) into v_avail from public.customer_credits where customer_id = pay.customer_id;
    if v_avail < v_credit then
      raise exception 'The credit from this payment has already been applied to another invoice. Reverse that first.';
    end if;
    delete from public.customer_credits where payment_id = p_payment and amount > 0;
  end if;

  for inv in select distinct invoice_id from public.payment_allocations where payment_id = p_payment loop
    delete from public.payment_allocations where payment_id = p_payment and invoice_id = inv;
    perform public.refresh_invoice(inv);
  end loop;

  update public.payments set match_status = 'unmatched', customer_id = null, invoice_id = null,
         matched_at = null, matched_by = null,
         manual_reason = coalesce(manual_reason || ' | ', '') || 'Unmatched: ' || p_reason
   where id = p_payment;
end $$;

grant execute on function public.unmatch_payment(uuid, text) to authenticated;
