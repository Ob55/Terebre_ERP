-- Security review, 1 Jan 2027.
-- 1. global_search skipped every access rule and anyone holding the public key could run it, signed in or not:
--    it gave out customer names and phones. Now it follows the caller's own access rules, and needs a login.
alter function public.global_search(text, int) security invoker;
alter function public.global_search(text, int) set search_path = public;
revoke all on function public.global_search(text, int) from public, anon;
grant execute on function public.global_search(text, int) to authenticated, service_role;

-- 2. create_receipt did not check who was asking. Same function, with the check first.
CREATE OR REPLACE FUNCTION public.create_receipt(p_payment uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  pay public.payments;
  v_rcpt uuid; v_rcpt_no text;
  alloc record;
  v_customer uuid;
begin
  if not (public.is_trusted() or coalesce(public.my_role() in ('admin', 'lead', 'finance'), false)) then
    raise exception 'Permission denied' using errcode = '42501';
  end if;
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
end $function$;
revoke all on function public.create_receipt(uuid) from public, anon;
grant execute on function public.create_receipt(uuid) to authenticated, service_role;

-- 3. Diet plans are health data: the care team and managers write them, not read-only or finance staff.
drop policy if exists "Staff manage diet plans" on public.diet_plans;
drop policy if exists care_manage_diet_plans on public.diet_plans;
create policy care_manage_diet_plans on public.diet_plans for all to authenticated
  using ((select public.my_role()) in ('admin', 'lead', 'care'))
  with check ((select public.my_role()) in ('admin', 'lead', 'care'));
revoke all on public.diet_plans from anon;
grant select, insert, update, delete on public.diet_plans to authenticated;
