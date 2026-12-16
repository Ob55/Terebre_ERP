-- Terebra ERP 0005: sell module support.

-- Store phones as 2547XXXXXXXX / 2541XXXXXXXX (the M-Pesa format).
create or replace function public.customer_phone_guard() returns trigger
language plpgsql as $$
begin
  new.phone := public.normalize_phone(new.phone);
  if new.phone !~ '^254[17][0-9]{8}$' then
    raise exception 'Enter a Kenyan mobile number, e.g. 0712 345 678';
  end if;
  new.email := nullif(lower(trim(new.email)), '');
  new.full_name := trim(new.full_name);
  return new;
end $$;

create trigger customer_phone_guard before insert or update of phone, email, full_name on public.customers
  for each row execute function public.customer_phone_guard();

update public.customers set phone = phone;  -- normalise any existing rows

-- SOP: never delete a customer, mark inactive instead.
drop policy if exists admin_delete on public.customers;

-- Customer ledger for statements: invoices debit, payments and credit notes credit.
create view public.v_customer_ledger with (security_invoker = true) as
select customer_id, invoice_date as txn_date, created_at, 'invoice'::text as kind, invoice_no as ref,
       total as debit, 0::numeric as credit, id as doc_id
  from public.invoices where status <> 'void'
union all
select customer_id, (received_at at time zone 'Africa/Nairobi')::date, created_at, 'payment',
       coalesce(mpesa_trans_id, reference, 'Payment'), 0, amount, id
  from public.payments where customer_id is not null
union all
select customer_id, txn_date, created_at, 'credit_note', cn_no, 0, amount, id
  from public.credit_notes;

grant select on public.v_customer_ledger to authenticated;
