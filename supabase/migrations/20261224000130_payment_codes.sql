-- Website orders paid to the Paybill: the customer types the M-Pesa code. A typed code proves nothing, so the
-- order is paid only when that code is among the payments Safaricom sent us, or staff find it on the statement.
create table if not exists public.payment_codes (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  so_id uuid not null references public.sales_orders(id),
  invoice_id uuid not null references public.invoices(id),
  code text not null check (code ~ '^[A-Z0-9]{10}$'),
  payer_name text not null,
  phone text not null,
  amount numeric(12,2) not null check (amount > 0),
  status text not null default 'pending' check (status in ('pending', 'confirmed', 'rejected')),
  payment_id uuid references public.payments(id) on delete set null,
  decided_at timestamptz,
  decided_by uuid references public.profiles(id)
);
-- One code pays one order. A rejected code (a typing mistake) may be entered again.
create unique index if not exists payment_codes_code_idx on public.payment_codes (code) where status <> 'rejected';
create unique index if not exists payment_codes_pending_idx on public.payment_codes (so_id) where status = 'pending';
create index if not exists payment_codes_so_idx on public.payment_codes (so_id);
create index if not exists payment_codes_phone_idx on public.payment_codes (phone, created_at);

alter table public.payment_codes enable row level security;
drop policy if exists payment_codes_read on public.payment_codes;
create policy payment_codes_read on public.payment_codes for select to authenticated using ((select public.is_staff()));
revoke all on public.payment_codes from anon, authenticated;
grant select on public.payment_codes to authenticated;
grant all on public.payment_codes to service_role;

-- Accept a customer's code. p_staff: a staff member has seen the money on the M-Pesa statement. Without it
-- the payment must already have arrived from Safaricom. Returns the payment.
create or replace function public.confirm_payment_code(p_id uuid, p_staff boolean default false) returns uuid
language plpgsql security definer set search_path = public as $$
declare c public.payment_codes; pay public.payments; v_pay uuid;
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
    v_pay := pay.id;
  elsif not p_staff then
    raise exception 'No payment with code % has arrived yet', c.code;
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

create or replace function public.reject_payment_code(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare c public.payment_codes;
begin
  perform public.require_role('admin', 'lead');
  update public.payment_codes set status = 'rejected', decided_at = now(), decided_by = auth.uid()
   where id = p_id and status = 'pending' returning * into c;
  if not found then raise exception 'This code has already been dealt with'; end if;
  -- Time to type the right code before the order expires.
  update public.sales_orders set expires_at = greatest(expires_at, now() + interval '2 hours') where id = c.so_id;
end $$;

-- A customer's code for their order. Returns the payment when it could be confirmed at once, otherwise null.
-- Errors the shop shows start with "SHOP:".
create or replace function public.submit_payment_code(p_key uuid, p_code text, p_name text) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_code text := upper(regexp_replace(coalesce(p_code, ''), '\s', '', 'g')); o record; c public.payment_codes; v_phone text; v_id uuid;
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
  if c.status = 'pending' then raise exception 'SHOP:checking'; end if;

  -- Made-up codes hold stock and waste staff time.
  if (select count(*) from public.payment_codes where phone = v_phone and created_at > now() - interval '1 day') >= 5
     or (select count(*) from public.payment_codes where status = 'pending') >= 100 then
    raise exception 'SHOP:too_many_codes';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('mpesa:' || v_code, 0));
  if public.payment_code_used(v_code) then raise exception 'SHOP:code_used'; end if;

  insert into public.payment_codes (so_id, invoice_id, code, payer_name, phone, amount)
  values (o.id, o.invoice_id, v_code, coalesce(nullif(trim(p_name), ''), o.full_name), v_phone, o.owed) returning id into v_id;
  if exists (select 1 from public.payments where mpesa_trans_id = v_code and match_status = 'unmatched' and amount >= o.owed) then
    return public.confirm_payment_code(v_id);
  end if;
  return null;
end $$;

-- Already spent: on any recorded payment, or claimed by another order. A payment still waiting to be matched is free.
create or replace function public.payment_code_used(p_code text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.payments where mpesa_trans_id = upper(p_code) and match_status <> 'unmatched')
      or exists (select 1 from public.payment_codes where code = upper(p_code) and status <> 'rejected')
$$;

-- Staff cannot record a code by hand while it is waiting to be confirmed for a website order.
create or replace function public.payment_code_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.source = 'manual' and new.mpesa_trans_id is not null
     and exists (select 1 from public.payment_codes where code = new.mpesa_trans_id and status = 'pending') then
    raise exception 'M-Pesa code % is waiting under Payments > To confirm for a website order', new.mpesa_trans_id;
  end if;
  return new;
end $$;
drop trigger if exists payment_guard_code on public.payments;   -- after payment_guard, which tidies the code
create trigger payment_guard_code before insert on public.payments
  for each row execute function public.payment_code_guard();

-- As before, but an order whose code is waiting to be confirmed never expires.
create or replace function public.expire_web_orders() returns int
language plpgsql security definer set search_path = public as $$
declare o record; n int := 0;
begin
  if not public.is_trusted() then raise exception 'Permission denied' using errcode = '42501'; end if;
  for o in
    select so.id from public.sales_orders so
     where so.source = 'web' and so.status = 'open' and so.expires_at < now()
       and exists (select 1 from public.invoices i where i.so_id = so.id and i.status <> 'void' and i.amount_paid = 0)
       and not exists (select 1 from public.payment_codes c where c.so_id = so.id and c.status = 'pending')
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

revoke all on function public.confirm_payment_code(uuid, boolean), public.reject_payment_code(uuid),
  public.submit_payment_code(uuid, text, text), public.payment_code_used(text), public.payment_code_guard(), public.expire_web_orders()
  from public, anon, authenticated;
grant execute on function public.confirm_payment_code(uuid, boolean), public.reject_payment_code(uuid) to authenticated, service_role;
grant execute on function public.submit_payment_code(uuid, text, text), public.payment_code_used(text), public.expire_web_orders() to service_role;
