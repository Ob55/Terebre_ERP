-- Patients pay from their own account with an M-Pesa prompt, and book appointments that are saved and paid for.

-- Columns the portal already uses; added to the live database by hand on 1 Jan 2027.
alter table public.customers add column if not exists referral_source text;
alter table public.health_profiles add column if not exists consent_reviews boolean;
alter table public.health_profiles add column if not exists consent_reviews_at timestamptz;

-- When we last asked Safaricom about a prompt, so many open pages do not ask at once.
alter table public.stk_requests add column if not exists checked_at timestamptz;

-- The consultation fee is a normal product, so Admin changes the price in Products. 'custom' keeps it out of stock and the shop.
insert into public.products (sku, name, line, unit, type, sell_price)
values ('SRV-CONSULT', 'Consultation fee', 'Services', 'visit', 'custom', 2000) on conflict (sku) do nothing;

alter table public.appointments drop constraint if exists appointments_status_check;
alter table public.appointments add constraint appointments_status_check
  check (status in ('awaiting_payment', 'booked', 'confirmed', 'in_progress', 'completed', 'cancelled', 'no_show'));
create index if not exists idx_appointments_so on public.appointments(so_id);

-- A patient books: one order for the fee, one invoice, one appointment that waits for the money. Same key = same booking.
create or replace function public.book_appointment(p_customer uuid, p_key uuid, p_practitioner text, p_mode text, p_at timestamptz, p_notes text)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_so uuid; v_owner uuid; v_fee uuid; v_inv uuid; r jsonb;
begin
  if not public.is_trusted() then raise exception 'Permission denied' using errcode = '42501'; end if;
  perform pg_advisory_xact_lock(hashtextextended(p_customer::text, 1));
  select id, customer_id into v_so, v_owner from public.sales_orders where web_key = p_key;
  if found then
    if v_owner <> p_customer then raise exception 'BOOK:not_found'; end if;
    select id into v_inv from public.invoices where so_id = v_so;
    return v_inv;
  end if;
  if p_at is null or p_at < now() or p_at > now() + interval '180 days' then raise exception 'BOOK:date'; end if;
  if (select count(*) from public.appointments where customer_id = p_customer and status = 'awaiting_payment') >= 2 then
    raise exception 'BOOK:too_many';
  end if;
  select id into v_fee from public.products where sku = 'SRV-CONSULT' and active and sell_price > 0;
  if not found then raise exception 'BOOK:no_fee'; end if;
  r := public.create_sales_order(jsonb_build_object('customer_id', p_customer, 'notes', 'Booked in the patient portal',
         'lines', jsonb_build_array(jsonb_build_object('product_id', v_fee, 'qty', 1, 'description', 'Consultation with ' || p_practitioner))));
  v_so := (r ->> 'so_id')::uuid;
  update public.sales_orders set source = 'web', web_key = p_key, expires_at = now() + interval '24 hours' where id = v_so;
  insert into public.appointments (customer_id, practitioner, mode, scheduled_at, status, so_id, notes)
  values (p_customer, p_practitioner, p_mode, p_at, 'awaiting_payment', v_so, nullif(btrim(p_notes), ''));
  select id into v_inv from public.invoices where so_id = v_so;
  return v_inv;
end $$;

-- However the fee is paid (prompt, Paybill or by staff), the appointment follows its invoice.
create or replace function public.appointment_follows_invoice() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'paid' then
    update public.appointments set status = 'booked' where so_id = new.so_id and status = 'awaiting_payment';
    if found then   -- nothing to pack or deliver
      update public.sales_orders set status = 'delivered', delivered_at = now() where id = new.so_id and status = 'open';
    end if;
  elsif new.status = 'void' then
    update public.appointments set status = 'cancelled' where so_id = new.so_id and status = 'awaiting_payment';
  end if;
  return null;
end $$;
drop trigger if exists appointment_follows_invoice on public.invoices;
create trigger appointment_follows_invoice after update of status on public.invoices
  for each row when (new.status is distinct from old.status and new.so_id is not null)
  execute function public.appointment_follows_invoice();

-- Reserve one prompt for the whole balance of a patient's own invoice, before asking Safaricom to send it.
-- The lock makes two taps or two open pages produce one prompt.
create or replace function public.claim_portal_prompt(p_customer uuid, p_invoice uuid, p_phone text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare i public.invoices; v_amount numeric; v_id uuid;
begin
  if not public.is_trusted() then raise exception 'Permission denied' using errcode = '42501'; end if;
  perform pg_advisory_xact_lock(hashtextextended(p_customer::text, 2));
  select * into i from public.invoices where id = p_invoice and customer_id = p_customer for update;
  if not found then raise exception 'PAY:not_found'; end if;
  if i.status = 'void' then raise exception 'PAY:cancelled'; end if;
  v_amount := ceil(i.total - i.amount_paid - i.credited);
  if v_amount < 1 then raise exception 'PAY:paid'; end if;
  if v_amount > 250000 then raise exception 'PAY:too_large'; end if;
  if exists (select 1 from public.stk_requests where invoice_id = i.id and status = 'sent' and created_at > now() - interval '90 seconds') then
    raise exception 'PAY:waiting';
  end if;
  if (select count(*) from public.stk_requests where phone = p_phone and created_at > now() - interval '10 minutes') >= 3
     or (select count(*) from public.stk_requests where customer_id = p_customer and created_at > now() - interval '1 hour') >= 6 then
    raise exception 'PAY:too_many_prompts';
  end if;
  insert into public.stk_requests (invoice_id, customer_id, account_ref, phone, amount)
  values (i.id, p_customer, i.invoice_no, p_phone, v_amount) returning id into v_id;
  return jsonb_build_object('id', v_id, 'amount', v_amount, 'ref', i.invoice_no);
end $$;

revoke all on function public.book_appointment(uuid, uuid, text, text, timestamptz, text),
  public.claim_portal_prompt(uuid, uuid, text), public.appointment_follows_invoice() from public, anon, authenticated;
grant execute on function public.book_appointment(uuid, uuid, text, text, timestamptz, text), public.claim_portal_prompt(uuid, uuid, text) to service_role;
