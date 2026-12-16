-- Terebra ERP 0001: enums and tables.
-- Every table: id, created_at, created_by, updated_at. Transactional tables also carry
-- is_manual / manual_reason / txn_date for Admin manual and backdated entry.
-- Amounts are KES numeric(12,2).

create extension if not exists pgcrypto;

-- Business date in Kenya.
create or replace function public.today_eat() returns date
language sql stable as $$ select (now() at time zone 'Africa/Nairobi')::date $$;

create type public.user_role       as enum ('admin', 'lead', 'supplier', 'viewer');
create type public.product_type    as enum ('stock', 'custom');
create type public.customer_type   as enum ('individual', 'retailer', 'clinic', 'other');
create type public.po_status       as enum ('draft', 'submitted', 'accepted', 'rejected', 'in_production', 'ready', 'received', 'closed', 'cancelled');
create type public.si_status       as enum ('submitted', 'approved', 'part_paid', 'paid', 'disputed');
create type public.so_status       as enum ('open', 'delivered', 'cancelled');
create type public.invoice_status  as enum ('unpaid', 'part_paid', 'paid', 'overdue', 'void');
create type public.payment_source  as enum ('mpesa', 'manual');
create type public.payment_method  as enum ('mpesa', 'cash', 'bank', 'cheque', 'other');
create type public.match_status    as enum ('matched', 'unmatched', 'credit');
create type public.movement_type   as enum ('grn', 'delivery', 'adjustment', 'reversal', 'opening');
create type public.notify_channel  as enum ('sms', 'email');
create type public.outbox_status   as enum ('pending', 'sent', 'failed', 'logged');

-- ---------------------------------------------------------------- people & config
create table public.suppliers (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid(),
  updated_at timestamptz not null default now(),
  name text not null,
  contact_person text,
  phone text,
  email text,
  kra_pin text,
  address text,
  payment_details text,
  terms_days int,
  active boolean not null default true
);

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid(),
  updated_at timestamptz not null default now(),
  full_name text not null default '',
  email text,
  phone text,
  role public.user_role not null default 'viewer',
  supplier_id uuid references public.suppliers(id),
  active boolean not null default true,
  constraint supplier_role_needs_supplier check (role <> 'supplier' or supplier_id is not null)
);

create table public.settings (
  id int primary key default 1 check (id = 1),
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid(),
  updated_at timestamptz not null default now(),
  company_name text not null default 'Terebra Agri Services Limited',
  address text,
  phone text,
  email text,
  kra_pin text,
  logo_url text,
  paybill_no text,
  customer_terms_days int not null default 7,
  supplier_terms_days int not null default 30,
  reminder_days int[] not null default '{-2,0,3}', -- relative to due date: day 5, due date, day 10
  default_supplier_id uuid references public.suppliers(id),
  invoice_footer text,
  vat_registered boolean not null default false
);

-- Document numbering. per_year kinds reset each calendar year.
create table public.doc_kinds (
  kind text primary key,
  prefix text not null,
  per_year boolean not null default true,
  pad int not null default 4
);

create table public.doc_sequences (
  kind text not null references public.doc_kinds(kind),
  year int not null,
  last_no int not null default 0,
  primary key (kind, year)
);

-- ---------------------------------------------------------------- catalogue
create table public.products (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid(),
  updated_at timestamptz not null default now(),
  sku text not null unique,
  name text not null,
  line text not null,               -- Herbal teas, Cashew, Flours
  unit text not null default 'pack', -- pack, gram, bottle
  pack_size text,
  type public.product_type not null default 'stock',
  cost_price numeric(12,2) not null default 0 check (cost_price >= 0),
  sell_price numeric(12,2) not null default 0 check (sell_price >= 0),
  low_stock_level numeric(12,2) not null default 0,
  active boolean not null default true
);

create table public.product_price_history (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid(),
  updated_at timestamptz not null default now(),
  product_id uuid not null references public.products(id) on delete cascade,
  cost_price numeric(12,2) not null,
  sell_price numeric(12,2) not null,
  effective_from timestamptz not null default now()
);

create table public.customers (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid(),
  updated_at timestamptz not null default now(),
  is_manual boolean not null default false,
  manual_reason text,
  txn_date date not null default public.today_eat(),
  customer_no text not null unique,
  full_name text not null,
  phone text not null,
  email text,
  location text,
  type public.customer_type not null default 'individual',
  notes text,
  active boolean not null default true,
  constraint manual_needs_reason check (not is_manual or coalesce(manual_reason, '') <> '')
);
create index customers_phone_idx on public.customers (phone);

create table public.custom_mixes (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid(),
  updated_at timestamptz not null default now(),
  name text not null,
  recipe_text text,
  recipe_lines jsonb not null default '[]',
  customer_id uuid references public.customers(id),
  formulator text not null default 'Dr. Jack Githae',
  default_price numeric(12,2),
  active boolean not null default true
);

-- ---------------------------------------------------------------- procure to pay
create table public.purchase_orders (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid(),
  updated_at timestamptz not null default now(),
  is_manual boolean not null default false,
  manual_reason text,
  txn_date date not null default public.today_eat(),
  po_no text not null unique,
  supplier_id uuid not null references public.suppliers(id),
  status public.po_status not null default 'draft',
  required_date date,
  notes text,
  submitted_at timestamptz,
  accepted_at timestamptz,
  rejected_reason text,
  total numeric(12,2) not null default 0,
  constraint manual_needs_reason check (not is_manual or coalesce(manual_reason, '') <> ''),
  constraint reject_needs_reason check (status <> 'rejected' or coalesce(rejected_reason, '') <> '')
);

create table public.sales_orders (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid(),
  updated_at timestamptz not null default now(),
  is_manual boolean not null default false,
  manual_reason text,
  txn_date date not null default public.today_eat(),
  so_no text not null unique,
  customer_id uuid not null references public.customers(id),
  status public.so_status not null default 'open',
  order_discount numeric(12,2) not null default 0 check (order_discount >= 0),
  delivered_at timestamptz,
  notes text,
  constraint manual_needs_reason check (not is_manual or coalesce(manual_reason, '') <> '')
);

create table public.so_lines (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid(),
  updated_at timestamptz not null default now(),
  so_id uuid not null references public.sales_orders(id) on delete cascade,
  product_id uuid references public.products(id),
  custom_mix_id uuid references public.custom_mixes(id),
  description text not null,
  qty numeric(12,2) not null check (qty > 0),
  unit_price numeric(12,2) not null check (unit_price >= 0),
  discount numeric(12,2) not null default 0 check (discount >= 0),
  line_total numeric(12,2) generated always as (round(qty * unit_price - discount, 2)) stored,
  constraint one_item check ((product_id is null) <> (custom_mix_id is null))
);
create index so_lines_so_idx on public.so_lines (so_id);

create table public.po_lines (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid(),
  updated_at timestamptz not null default now(),
  po_id uuid not null references public.purchase_orders(id) on delete cascade,
  product_id uuid references public.products(id),
  custom_mix_id uuid references public.custom_mixes(id),
  description text not null,         -- snapshot so suppliers never need the products table
  recipe_text text,                  -- copied from the custom mix for the supplier
  attachment_url text,
  qty numeric(12,2) not null check (qty > 0),
  unit_cost numeric(12,2) not null default 0 check (unit_cost >= 0),
  line_total numeric(12,2) generated always as (round(qty * unit_cost, 2)) stored,
  so_line_id uuid references public.so_lines(id),
  constraint one_item check ((product_id is null) <> (custom_mix_id is null))
);
create index po_lines_po_idx on public.po_lines (po_id);

create table public.goods_received (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid(),
  updated_at timestamptz not null default now(),
  is_manual boolean not null default false,
  manual_reason text,
  txn_date date not null default public.today_eat(),
  grn_no text not null unique,
  po_id uuid not null references public.purchase_orders(id),
  received_at timestamptz not null default now(),
  received_by uuid default auth.uid(),
  notes text,
  constraint manual_needs_reason check (not is_manual or coalesce(manual_reason, '') <> '')
);

create table public.grn_lines (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid(),
  updated_at timestamptz not null default now(),
  grn_id uuid not null references public.goods_received(id) on delete cascade,
  po_line_id uuid not null references public.po_lines(id),
  qty numeric(12,2) not null check (qty > 0)
);

create table public.supplier_invoices (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid(),
  updated_at timestamptz not null default now(),
  is_manual boolean not null default false,
  manual_reason text,
  txn_date date not null default public.today_eat(),
  inv_no text not null unique,
  supplier_ref text,
  supplier_id uuid not null references public.suppliers(id),
  po_id uuid references public.purchase_orders(id),  -- null only for opening balances
  status public.si_status not null default 'submitted',
  invoice_date date not null default public.today_eat(),
  due_date date,
  total numeric(12,2) not null default 0,
  amount_paid numeric(12,2) not null default 0,
  pdf_url text,
  approved_at timestamptz,
  approved_by uuid,
  dispute_reason text,
  constraint manual_needs_reason check (not is_manual or coalesce(manual_reason, '') <> '')
);

create table public.supplier_invoice_lines (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid(),
  updated_at timestamptz not null default now(),
  supplier_invoice_id uuid not null references public.supplier_invoices(id) on delete cascade,
  po_line_id uuid references public.po_lines(id),
  description text not null,
  qty numeric(12,2) not null check (qty > 0),
  unit_cost numeric(12,2) not null check (unit_cost >= 0),
  line_total numeric(12,2) generated always as (round(qty * unit_cost, 2)) stored
);

create table public.supplier_payments (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid(),
  updated_at timestamptz not null default now(),
  is_manual boolean not null default false,
  manual_reason text,
  txn_date date not null default public.today_eat(),
  supplier_invoice_id uuid not null references public.supplier_invoices(id),
  supplier_id uuid not null references public.suppliers(id),
  amount numeric(12,2) not null check (amount > 0),
  paid_at date not null default public.today_eat(),
  method public.payment_method not null default 'bank',
  reference text,
  constraint manual_needs_reason check (not is_manual or coalesce(manual_reason, '') <> '')
);

-- ---------------------------------------------------------------- order to cash
create table public.invoices (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid(),
  updated_at timestamptz not null default now(),
  is_manual boolean not null default false,
  manual_reason text,
  txn_date date not null default public.today_eat(),
  invoice_no text not null unique,
  so_id uuid references public.sales_orders(id),     -- null only for opening balances
  customer_id uuid not null references public.customers(id),
  invoice_date date not null default public.today_eat(),
  due_date date not null,
  subtotal numeric(12,2) not null default 0,
  discount numeric(12,2) not null default 0,
  total numeric(12,2) not null default 0,
  amount_paid numeric(12,2) not null default 0,  -- payments allocated + customer credit applied
  credited numeric(12,2) not null default 0,     -- credit notes
  status public.invoice_status not null default 'unpaid',
  sent_at timestamptz,
  voided_at timestamptz,
  void_reason text,
  status_override_reason text,
  constraint manual_needs_reason check (not is_manual or coalesce(manual_reason, '') <> ''),
  constraint void_needs_reason check (status <> 'void' or coalesce(void_reason, '') <> '')
);
create index invoices_customer_idx on public.invoices (customer_id, status);

create table public.invoice_lines (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid(),
  updated_at timestamptz not null default now(),
  invoice_id uuid not null references public.invoices(id) on delete cascade,
  so_line_id uuid references public.so_lines(id),
  description text not null,
  qty numeric(12,2) not null,
  unit_price numeric(12,2) not null,
  discount numeric(12,2) not null default 0,
  line_total numeric(12,2) generated always as (round(qty * unit_price - discount, 2)) stored
);

create table public.credit_notes (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid(),
  updated_at timestamptz not null default now(),
  is_manual boolean not null default false,
  manual_reason text,
  txn_date date not null default public.today_eat(),
  cn_no text not null unique,
  invoice_id uuid not null references public.invoices(id),
  customer_id uuid not null references public.customers(id),
  amount numeric(12,2) not null check (amount > 0),
  reason text not null,
  constraint manual_needs_reason check (not is_manual or coalesce(manual_reason, '') <> '')
);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid(),
  updated_at timestamptz not null default now(),
  is_manual boolean not null default false,
  manual_reason text,
  txn_date date not null default public.today_eat(),
  source public.payment_source not null,
  method public.payment_method not null default 'mpesa',
  mpesa_trans_id text unique,          -- the double-posting guard (C2B, STK and manual codes)
  reference text,                      -- bank or cash reference
  msisdn text,
  payer_name text,
  amount numeric(12,2) not null check (amount > 0),
  bill_ref text,
  received_at timestamptz not null default now(),
  customer_id uuid references public.customers(id),
  invoice_id uuid references public.invoices(id), -- first invoice it was applied to
  match_status public.match_status not null default 'unmatched',
  matched_at timestamptz,
  matched_by uuid,
  raw jsonb,
  constraint manual_needs_reason check (not is_manual or coalesce(manual_reason, '') <> '')
);
create index payments_unmatched_idx on public.payments (match_status) where match_status = 'unmatched';

create table public.payment_allocations (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid(),
  updated_at timestamptz not null default now(),
  payment_id uuid not null references public.payments(id),
  invoice_id uuid not null references public.invoices(id),
  amount numeric(12,2) not null check (amount > 0)
);
create index payment_allocations_invoice_idx on public.payment_allocations (invoice_id);

-- Customer credit ledger: + overpayment, - applied to an invoice.
create table public.customer_credits (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid(),
  updated_at timestamptz not null default now(),
  customer_id uuid not null references public.customers(id),
  amount numeric(12,2) not null check (amount <> 0),
  payment_id uuid references public.payments(id),
  invoice_id uuid references public.invoices(id),
  note text
);
create index customer_credits_customer_idx on public.customer_credits (customer_id);

create table public.stk_requests (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid(),
  updated_at timestamptz not null default now(),
  invoice_id uuid not null references public.invoices(id),
  phone text not null,
  amount numeric(12,2) not null,
  merchant_request_id text,
  checkout_request_id text unique,
  status text not null default 'sent',  -- sent, success, failed, cancelled
  result_code int,
  result_desc text,
  mpesa_receipt text,
  raw jsonb
);

-- ---------------------------------------------------------------- stock
create table public.stock_movements (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid(),
  updated_at timestamptz not null default now(),
  is_manual boolean not null default false,
  manual_reason text,
  txn_date date not null default public.today_eat(),
  product_id uuid not null references public.products(id),
  qty numeric(12,2) not null check (qty <> 0),
  type public.movement_type not null,
  ref_table text,
  ref_id uuid,
  reason text,
  constraint manual_needs_reason check (not is_manual or coalesce(manual_reason, '') <> ''),
  constraint adjustment_needs_reason check (type not in ('adjustment', 'opening') or coalesce(reason, manual_reason, '') <> '')
);
create index stock_movements_product_idx on public.stock_movements (product_id);

-- Reserved quantity for open sales orders; released on delivery or void.
create table public.stock_reservations (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid(),
  updated_at timestamptz not null default now(),
  product_id uuid not null references public.products(id),
  so_line_id uuid not null unique references public.so_lines(id) on delete cascade,
  qty numeric(12,2) not null check (qty > 0),
  released_at timestamptz,
  release_reason text
);
create index stock_reservations_open_idx on public.stock_reservations (product_id) where released_at is null;

-- ---------------------------------------------------------------- notifications & audit
create table public.reminders (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid(),
  updated_at timestamptz not null default now(),
  invoice_id uuid not null references public.invoices(id),
  type text not null,  -- before_due, due, overdue
  channel public.notify_channel not null,
  sent_at timestamptz not null default now(),
  unique (invoice_id, type, channel)
);

create table public.notification_outbox (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid(),
  updated_at timestamptz not null default now(),
  channel public.notify_channel not null,
  to_address text not null,
  subject text,
  body text not null,
  template text,
  related_table text,
  related_id uuid,
  status public.outbox_status not null default 'pending',
  provider_ref text,
  error text,
  sent_at timestamptz
);

-- In-app notifications under the header bell.
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid(),
  updated_at timestamptz not null default now(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  body text,
  link text,
  read_at timestamptz
);
create index notifications_user_idx on public.notifications (user_id, read_at);

create table public.audit_log (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  table_name text not null,
  record_id text,
  action text not null,   -- INSERT, UPDATE, DELETE
  before jsonb,
  after jsonb,
  user_id uuid
);
create index audit_log_record_idx on public.audit_log (table_name, record_id);
create index audit_log_created_idx on public.audit_log (created_at desc);

-- ---------------------------------------------------------------- updated_at everywhere
create or replace function public.touch_updated_at() returns trigger
language plpgsql as $$ begin new.updated_at := now(); return new; end $$;

do $$
declare t text;
begin
  for t in
    select table_name from information_schema.columns
    where table_schema = 'public' and column_name = 'updated_at'
  loop
    execute format('create trigger touch_updated_at before update on public.%I
                    for each row execute function public.touch_updated_at()', t);
  end loop;
end $$;
