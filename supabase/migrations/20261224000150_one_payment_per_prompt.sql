-- One M-Pesa payment, stored once. Safaricom tells us about a prompt up to three times: its callback (with the code),
-- our status check (no code), and the Paybill confirmation (with the code). Without the code the unique index cannot
-- see that they are the same money, so this pairs them by account number and amount. Each stored payment is paired
-- once only: a customer who really pays twice is still counted twice.
create or replace function public.record_mpesa_payment(
  p_code text, p_amount numeric, p_bill_ref text, p_msisdn text, p_payer_name text, p_received_at timestamptz, p_raw jsonb,
  p_stk uuid default null   -- the prompt this is the result of; null = a Paybill confirmation
) returns uuid              -- the new payment, or null when this money was already stored
language plpgsql security definer set search_path = public as $$
declare
  v_code text := nullif(upper(regexp_replace(coalesce(p_code, ''), '\s', '', 'g')), '');
  v_ref text := upper(regexp_replace(coalesce(p_bill_ref, ''), '[^A-Za-z0-9]', '', 'g'));
  k public.stk_requests; pay public.payments; v_id uuid;
begin
  if not public.is_trusted() then raise exception 'Permission denied' using errcode = '42501'; end if;
  if p_stk is null and v_code is null then raise exception 'A Paybill payment needs its M-Pesa code'; end if;
  -- Reports of the same money wait for each other.
  perform pg_advisory_xact_lock(hashtextextended('mpesa-ref:' || v_ref, 0));

  if p_stk is not null then
    select * into k from public.stk_requests where id = p_stk for update;
    if not found then raise exception 'Prompt not found'; end if;
    if k.payment_id is not null then
      select * into pay from public.payments where id = k.payment_id for update;
      if v_code is null or pay.voided_at is not null or pay.mpesa_trans_id = v_code then return null; end if;
      if pay.mpesa_trans_id is null and not exists (select 1 from public.payments where mpesa_trans_id = v_code) then
        update public.payments set mpesa_trans_id = v_code where id = pay.id;
        return null;
      end if;
      -- Paired with another code: this one is different money, so it is stored below unless we have it.
    elsif v_code is null then
      -- The status check came after the Paybill confirmation.
      select p.* into pay from public.payments p
       where p.source = 'mpesa' and p.mpesa_trans_id is not null and p.voided_at is null and p.amount = p_amount
         and v_ref <> '' and upper(regexp_replace(coalesce(p.bill_ref, ''), '[^A-Za-z0-9]', '', 'g')) = v_ref
         and p.created_at > k.created_at - interval '1 minute'
         and not exists (select 1 from public.stk_requests s where s.payment_id = p.id)
       order by p.created_at limit 1 for update;
      if found then
        update public.stk_requests set payment_id = pay.id, mpesa_receipt = coalesce(mpesa_receipt, pay.mpesa_trans_id) where id = k.id;
        return null;
      end if;
    end if;
  elsif not exists (select 1 from public.payments where mpesa_trans_id = v_code) then
    -- The Paybill confirmation came after the status check.
    select p.* into pay from public.payments p join public.stk_requests s on s.payment_id = p.id
     where p.source = 'mpesa' and p.mpesa_trans_id is null and p.voided_at is null and p.amount = p_amount
       and v_ref <> '' and upper(regexp_replace(coalesce(p.bill_ref, ''), '[^A-Za-z0-9]', '', 'g')) = v_ref
       and p.created_at > now() - interval '7 days'
     order by p.created_at limit 1 for update of p;
    if found then
      update public.payments set mpesa_trans_id = v_code, payer_name = coalesce(payer_name, p_payer_name) where id = pay.id;
      update public.stk_requests set mpesa_receipt = coalesce(mpesa_receipt, v_code) where payment_id = pay.id;
      return null;
    end if;
  end if;

  insert into public.payments (source, method, mpesa_trans_id, reference, amount, bill_ref, msisdn, payer_name, received_at, raw)
  values ('mpesa', 'mpesa', v_code, case when v_code is null then 'STK ' || k.checkout_request_id end, p_amount, p_bill_ref,
          p_msisdn, p_payer_name, coalesce(p_received_at, now()), p_raw)
  on conflict (mpesa_trans_id) do nothing returning id into v_id;
  if p_stk is not null and k.payment_id is null then
    update public.stk_requests set payment_id = coalesce(v_id, (select id from public.payments where mpesa_trans_id = v_code)) where id = k.id;
  end if;
  return v_id;
end $$;

revoke all on function public.record_mpesa_payment(text, numeric, text, text, text, timestamptz, jsonb, uuid) from public, anon, authenticated;
grant execute on function public.record_mpesa_payment(text, numeric, text, text, text, timestamptz, jsonb, uuid) to service_role;
