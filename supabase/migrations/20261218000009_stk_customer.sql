-- Terebra ERP 0009: M-Pesa prompts (STK push) for a customer's whole balance, not only one invoice.
alter table public.stk_requests alter column invoice_id drop not null;
alter table public.stk_requests add column if not exists customer_id uuid references public.customers(id);
alter table public.stk_requests add column if not exists account_ref text;
update public.stk_requests r set customer_id = i.customer_id, account_ref = i.invoice_no
  from public.invoices i where i.id = r.invoice_id and r.customer_id is null;
alter table public.stk_requests add constraint stk_target check (invoice_id is not null or customer_id is not null);
create index if not exists stk_requests_customer_idx on public.stk_requests (customer_id, created_at desc);
-- The payment a prompt produced. Set by the callback or by "Check status", so the two never double-post.
alter table public.stk_requests add column if not exists payment_id uuid references public.payments(id);
