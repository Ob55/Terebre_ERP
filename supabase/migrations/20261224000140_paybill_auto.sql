-- Paybill codes confirmed by the system. Once the Paybill is connected (ERP > Settings > M-Pesa), Safaricom reports
-- every payment to us, so a code we have not received is wrong or late, and the customer is asked to check it.
alter table public.settings add column if not exists paybill_auto_at timestamptz;   -- when it was connected; null = staff confirm

-- Safaricom's test system can report made-up payments. Once the real Paybill is connected, only its payments count.
create or replace function public.from_our_paybill(pay public.payments) returns boolean
language sql stable security definer set search_path = public as $$
  select pay.source <> 'mpesa' or s.paybill_auto_at is null or pay.raw ->> 'BusinessShortCode' = s.paybill_no
    from public.settings s where s.id = 1
$$;

drop function if exists public.confirm_payment_code(uuid, boolean);
create or replace function public.confirm_payment_code(p_id uuid, p_staff boolean default false, p_name text default null) returns uuid
language plpgsql security definer set search_path = public as $$
declare c public.payment_codes; pay public.payments; v_pay uuid; v_name text := nullif(trim(coalesce(p_name, '')), '');
begin
  perform public.require_role('admin', 'lead');
  select * into c from public.payment_codes where id = p_id for update;
  if not found then raise exception 'Payment code not found'; end if;
  if c.status <> 'pending' then raise exception 'This code has already been %', c.status; end if;
  perform pg_advisory_xact_lock(hashtextextended('mpesa:' || c.code, 0));
  if exists (select 1 from public.sales_orders where id = c.so_id and status = 'cancelled') then
    raise exception 'This order was cancelled. Reject the code and refund the customer.';
  end if;

  select * into pay from public.payments where mpesa_trans_id = c.code for update;
  if found then
    if pay.match_status <> 'unmatched' then raise exception 'M-Pesa code % has already been used for another payment', c.code; end if;
    if pay.amount < c.amount then raise exception 'Only KES % arrived with code %, and the order is KES %', pay.amount, c.code, c.amount; end if;
    if not public.from_our_paybill(pay) then raise exception 'Code % was not paid to our Paybill', c.code; end if;
    v_pay := pay.id;
    v_name := coalesce(nullif(trim(pay.payer_name), ''), v_name);
  elsif not p_staff then
    raise exception 'No payment with code % has arrived yet', c.code;
  end if;

  -- Paybill customers do not type their name: it comes from the payment (or from the statement staff read).
  if v_name is not null then
    update public.customers set full_name = v_name
     where full_name = 'M-Pesa customer' and id = (select customer_id from public.invoices where id = c.invoice_id);
    if c.payer_name = 'M-Pesa customer' then update public.payment_codes set payer_name = v_name where id = c.id; end if;
    c.payer_name := case when c.payer_name = 'M-Pesa customer' then v_name else c.payer_name end;
  end if;
  update public.payment_codes set status = 'confirmed', decided_at = now(), decided_by = auth.uid() where id = c.id;
  if v_pay is null then
    insert into public.payments (source, method, mpesa_trans_id, amount, bill_ref, payer_name, msisdn, received_at)
    values ('manual', 'mpesa', c.code, c.amount, (select invoice_no from public.invoices where id = c.invoice_id), c.payer_name, c.phone, now())
    returning id into v_pay;
  end if;
  perform public.apply_payment(v_pay, c.invoice_id);
  update public.payment_codes set payment_id = v_pay where id = c.id;
  return v_pay;
end $$;

create or replace function public.submit_payment_code(p_key uuid, p_code text, p_name text) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_code text := upper(regexp_replace(coalesce(p_code, ''), '\s', '', 'g')); o record; c public.payment_codes; v_phone text; v_id uuid;
  v_auto boolean := (select paybill_auto_at is not null from public.settings where id = 1);
begin
  if not public.is_trusted() then raise exception 'Permission denied' using errcode = '42501'; end if;
  if v_code !~ '^[A-Z0-9]{10}$' then raise exception 'SHOP:bad_code'; end if;
  select so.id, so.status as so_status, i.id as invoice_id, i.status, i.total - i.amount_paid - i.credited as owed, cu.phone, cu.full_name
    into o from public.sales_orders so join public.invoices i on i.so_id = so.id join public.customers cu on cu.id = so.customer_id
   where so.web_key = p_key and so.source = 'web' for update of so;
  if not found then raise exception 'SHOP:not_found'; end if;
  v_phone := o.phone;

  select * into c from public.payment_codes where so_id = o.id and status <> 'rejected' order by created_at desc limit 1;
  if found and c.code = v_code then return c.payment_id; end if;       -- the same code twice is the same request
  if o.status = 'paid' or o.owed <= 0 then raise exception 'SHOP:paid'; end if;
  if o.so_status = 'cancelled' or o.status = 'void' then raise exception 'SHOP:expired'; end if;
  if c.status = 'pending' then
    if not v_auto then raise exception 'SHOP:checking'; end if;        -- staff are looking for the first one
    update public.payment_codes set status = 'rejected', decided_at = now() where id = c.id;   -- the customer corrects it
  end if;

  -- Made-up codes hold stock and waste staff time.
  if (select count(*) from public.payment_codes where phone = v_phone and created_at > now() - interval '1 day') >= 5
     or (select count(*) from public.payment_codes where status = 'pending') >= 100 then
    raise exception 'SHOP:too_many_codes';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('mpesa:' || v_code, 0));
  if public.payment_code_used(v_code) then raise exception 'SHOP:code_used'; end if;

  insert into public.payment_codes (so_id, invoice_id, code, payer_name, phone, amount)
  values (o.id, o.invoice_id, v_code, coalesce(nullif(trim(p_name), ''), o.full_name), v_phone, o.owed) returning id into v_id;
  if exists (select 1 from public.payments p where p.mpesa_trans_id = v_code and p.match_status = 'unmatched' and p.amount >= o.owed and public.from_our_paybill(p)) then
    return public.confirm_payment_code(v_id);
  end if;
  return null;
end $$;

-- As before, but once codes are checked automatically a code nobody paid stops holding the order after a day.
create or replace function public.expire_web_orders() returns int
language plpgsql security definer set search_path = public as $$
declare o record; n int := 0;
begin
  if not public.is_trusted() then raise exception 'Permission denied' using errcode = '42501'; end if;
  for o in
    select so.id from public.sales_orders so
     where so.source = 'web' and so.status = 'open' and so.expires_at < now()
       and exists (select 1 from public.invoices i where i.so_id = so.id and i.status <> 'void' and i.amount_paid = 0)
       and not exists (select 1 from public.payment_codes c where c.so_id = so.id and c.status = 'pending'
                          and ((select paybill_auto_at from public.settings where id = 1) is null or c.created_at > now() - interval '1 day'))
       and not exists (select 1 from public.stk_requests k join public.invoices i on i.id = k.invoice_id
                        where i.so_id = so.id
                          and (k.status = 'success' or (k.status = 'sent' and k.created_at > now() - interval '1 day')))
     for update of so skip locked
  loop
    perform public.cancel_sales_order(o.id, 'Online order not paid in time');
    n := n + 1;
  end loop;
  return n;
end $$;

revoke all on function public.from_our_paybill(public.payments), public.confirm_payment_code(uuid, boolean, text),
  public.submit_payment_code(uuid, text, text), public.expire_web_orders() from public, anon, authenticated;
grant execute on function public.confirm_payment_code(uuid, boolean, text) to authenticated, service_role;
grant execute on function public.from_our_paybill(public.payments), public.submit_payment_code(uuid, text, text), public.expire_web_orders() to service_role;
