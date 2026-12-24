-- Link profiles to customers for the customer portal.
alter table public.profiles add column if not exists customer_id uuid references public.customers(id);

-- Constraint: customer role requires a customer_id (mirrors supplier_id pattern).
alter table public.profiles drop constraint if exists customer_role_needs_customer;
alter table public.profiles add constraint customer_role_needs_customer
  check (role <> 'customer' or customer_id is not null);

create index if not exists idx_profiles_customer on public.profiles(customer_id);

-- RLS: customers can read their own profile and their own customer record.
create policy customer_own_profile on public.profiles
  for select to authenticated
  using (id = auth.uid());

create policy customer_own_record on public.customers
  for select to authenticated
  using (
    id in (select customer_id from public.profiles where id = auth.uid() and role = 'customer')
  );

-- Customers can read their own invoices, quotations, receipts, delivery notes.
create policy customer_own_invoices on public.invoices
  for select to authenticated
  using (
    customer_id in (select customer_id from public.profiles where id = auth.uid() and role = 'customer')
  );

create policy customer_own_quotations on public.quotations
  for select to authenticated
  using (
    customer_id in (select customer_id from public.profiles where id = auth.uid() and role = 'customer')
  );

create policy customer_own_receipts on public.receipts
  for select to authenticated
  using (
    customer_id in (select customer_id from public.profiles where id = auth.uid() and role = 'customer')
  );

create policy customer_own_delivery_notes on public.delivery_notes
  for select to authenticated
  using (
    customer_id in (select customer_id from public.profiles where id = auth.uid() and role = 'customer')
  );

-- Customers can read line items for their own documents.
create policy customer_own_invoice_lines on public.invoice_lines
  for select to authenticated
  using (
    invoice_id in (
      select id from public.invoices
      where customer_id in (select customer_id from public.profiles where id = auth.uid() and role = 'customer')
    )
  );

create policy customer_own_quote_lines on public.quote_lines
  for select to authenticated
  using (
    quote_id in (
      select id from public.quotations
      where customer_id in (select customer_id from public.profiles where id = auth.uid() and role = 'customer')
    )
  );

create policy customer_own_receipt_lines on public.receipt_lines
  for select to authenticated
  using (
    receipt_id in (
      select id from public.receipts
      where customer_id in (select customer_id from public.profiles where id = auth.uid() and role = 'customer')
    )
  );

create policy customer_own_dn_lines on public.dn_lines
  for select to authenticated
  using (
    dn_id in (
      select id from public.delivery_notes
      where customer_id in (select customer_id from public.profiles where id = auth.uid() and role = 'customer')
    )
  );

-- Customers can read their own payments.
create policy customer_own_payments on public.payments
  for select to authenticated
  using (
    customer_id in (select customer_id from public.profiles where id = auth.uid() and role = 'customer')
  );

-- Customers can update their own record (phone, email, location).
create policy customer_update_own_record on public.customers
  for update to authenticated
  using (id in (select customer_id from public.profiles where id = auth.uid() and role = 'customer'))
  with check (id in (select customer_id from public.profiles where id = auth.uid() and role = 'customer'));

-- Customer feedback table.
create table if not exists public.customer_feedback (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid references public.customers(id),
  user_id uuid references auth.users(id),
  reason text not null,
  name text not null default '',
  phone text,
  message text not null,
  created_at timestamptz not null default now()
);
alter table public.customer_feedback enable row level security;

create policy feedback_insert on public.customer_feedback
  for insert to authenticated
  with check (user_id = auth.uid());

create policy feedback_own_read on public.customer_feedback
  for select to authenticated
  using (user_id = auth.uid());

create policy feedback_staff_read on public.customer_feedback
  for select to authenticated
  using (exists (select 1 from public.profiles where id = auth.uid() and role in ('admin', 'lead', 'care') and active));
