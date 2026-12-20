-- Stage 3: Delivery and Service Messages
-- R16: Delivery management (zones, riders, tracking, proof of delivery)
-- R17: Complaints and ratings
-- R18: Service message templates

-- R16: Delivery zones
create table if not exists public.delivery_zones (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  name text not null unique,
  fee numeric(12,2) not null default 0,
  estimated_days int default 1,
  active boolean default true
);

-- R16: Riders / couriers
create table if not exists public.riders (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  full_name text not null,
  phone text not null,
  email text,
  type text not null default 'rider' check (type in ('rider','courier','self')),
  zone_ids uuid[] default '{}',
  active boolean default true,
  notes text
);

-- R16: Delivery tracking
alter table public.delivery_notes add column if not exists delivery_option text default 'door' check (delivery_option in ('door','pickup','parcel'));
alter table public.delivery_notes add column if not exists zone_id uuid references public.delivery_zones(id);
alter table public.delivery_notes add column if not exists rider_id uuid references public.riders(id);
alter table public.delivery_notes add column if not exists tracking_code text;
alter table public.delivery_notes add column if not exists delivery_code text;
alter table public.delivery_notes add column if not exists proof_photo_url text;
alter table public.delivery_notes add column if not exists delivery_fee numeric(12,2) default 0;
alter table public.delivery_notes add column if not exists failed_count int default 0;
alter table public.delivery_notes add column if not exists callback_task text;

-- R17: Complaints
create table if not exists public.complaints (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  complaint_no text not null unique default public.next_doc_no('complaint'),
  customer_id uuid not null references public.customers(id),
  so_id uuid references public.sales_orders(id),
  dn_id uuid references public.delivery_notes(id),
  batch_id uuid references public.batches(id),
  category text not null default 'product' check (category in ('product','delivery','service','billing','other')),
  description text not null,
  status text not null default 'open' check (status in ('open','investigating','resolved','closed')),
  priority text not null default 'normal' check (priority in ('low','normal','high','urgent')),
  assigned_to uuid references public.profiles(id),
  resolution text,
  resolved_at timestamptz,
  callback_scheduled timestamptz,
  callback_done boolean default false,
  notes text
);

insert into public.doc_kinds (kind, prefix, per_year, pad) values
  ('complaint', 'CMP', true, 4)
on conflict (kind) do nothing;

-- R17: Ratings
create table if not exists public.ratings (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  customer_id uuid not null references public.customers(id),
  so_id uuid references public.sales_orders(id),
  dn_id uuid references public.delivery_notes(id),
  product_rating int check (product_rating between 1 and 5),
  delivery_rating int check (delivery_rating between 1 and 5),
  nps_score int check (nps_score between 0 and 10),
  comment text,
  follow_up_action text
);

-- R18: Service message templates
create table if not exists public.message_templates (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  event_type text not null unique,
  channel text not null default 'sms' check (channel in ('sms','email','whatsapp')),
  subject text,
  body_template text not null,
  variables text[] default '{}',
  active boolean default true
);

-- Seed default templates
insert into public.message_templates (event_type, channel, subject, body_template, variables) values
  ('po_submitted', 'sms', null, 'Hi {{supplier_name}}, Terebra has submitted PO {{po_no}}. Please review and confirm.', '{supplier_name,po_no}'),
  ('appointment_booked', 'sms', null, 'Hi {{customer_name}}, your appointment with {{practitioner}} is confirmed for {{date}} at {{time}}. Reply CANCEL to cancel.', '{customer_name,practitioner,date,time}'),
  ('appointment_reminder', 'sms', null, 'Reminder: Your appointment with {{practitioner}} is tomorrow at {{time}}. Location: {{location}}.', '{customer_name,practitioner,time,location}'),
  ('invoice_issued', 'sms', null, 'Hi {{customer_name}}, invoice {{invoice_no}} for Ksh {{amount}} has been issued. Pay via M-Pesa Paybill 522522, Account {{account}}.', '{customer_name,invoice_no,amount,account}'),
  ('payment_matched', 'sms', null, 'Thank you {{customer_name}}! Your payment of Ksh {{amount}} ({{ref}}) has been received and matched to invoice {{invoice_no}}.', '{customer_name,amount,ref,invoice_no}'),
  ('delivery_dispatched', 'sms', null, 'Hi {{customer_name}}, your order {{so_no}} has been dispatched. Delivery code: {{code}}. Track: {{link}}.', '{customer_name,so_no,code,link}'),
  ('delivery_delivered', 'sms', null, 'Hi {{customer_name}}, your order has been delivered! Please rate your experience: {{link}}.', '{customer_name,link}')
on conflict (event_type) do nothing;

-- Message log
create table if not exists public.message_log (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  template_id uuid references public.message_templates(id),
  event_type text not null,
  channel text not null,
  recipient text not null,
  customer_id uuid references public.customers(id),
  content text not null,
  status text not null default 'queued' check (status in ('queued','sent','delivered','failed','bounced')),
  error_message text,
  related_id uuid,
  related_type text
);

-- Indexes
create index if not exists idx_complaints_customer on public.complaints(customer_id);
create index if not exists idx_complaints_status on public.complaints(status);
create index if not exists idx_ratings_customer on public.ratings(customer_id);
create index if not exists idx_ratings_so on public.ratings(so_id);
create index if not exists idx_message_log_customer on public.message_log(customer_id);
create index if not exists idx_message_log_status on public.message_log(status);

-- RLS
alter table public.delivery_zones enable row level security;
alter table public.riders enable row level security;
alter table public.complaints enable row level security;
alter table public.ratings enable row level security;
alter table public.message_templates enable row level security;
alter table public.message_log enable row level security;

-- Delivery zones: staff read, admin write
create policy staff_select on public.delivery_zones for select to authenticated
  using (exists (select 1 from public.profiles where id = auth.uid() and role in ('admin','lead','viewer') and active));
create policy admin_insert on public.delivery_zones for insert to authenticated
  with check (exists (select 1 from public.profiles where id = auth.uid() and role = 'admin' and active));
create policy admin_update on public.delivery_zones for update to authenticated
  using (exists (select 1 from public.profiles where id = auth.uid() and role = 'admin' and active));
create policy admin_delete on public.delivery_zones for delete to authenticated
  using (exists (select 1 from public.profiles where id = auth.uid() and role = 'admin' and active));

create policy staff_select on public.riders for select to authenticated
  using (exists (select 1 from public.profiles where id = auth.uid() and role in ('admin','lead','viewer') and active));
create policy staff_insert on public.riders for insert to authenticated
  with check (exists (select 1 from public.profiles where id = auth.uid() and role in ('admin','lead') and active));
create policy staff_update on public.riders for update to authenticated
  using (exists (select 1 from public.profiles where id = auth.uid() and role in ('admin','lead') and active));
create policy admin_delete on public.riders for delete to authenticated
  using (exists (select 1 from public.profiles where id = auth.uid() and role = 'admin' and active));

create policy staff_select on public.complaints for select to authenticated
  using (exists (select 1 from public.profiles where id = auth.uid() and role in ('admin','lead','viewer') and active));
create policy staff_insert on public.complaints for insert to authenticated
  with check (exists (select 1 from public.profiles where id = auth.uid() and role in ('admin','lead') and active));
create policy staff_update on public.complaints for update to authenticated
  using (exists (select 1 from public.profiles where id = auth.uid() and role in ('admin','lead') and active));
create policy admin_delete on public.complaints for delete to authenticated
  using (exists (select 1 from public.profiles where id = auth.uid() and role = 'admin' and active));

create policy staff_select on public.ratings for select to authenticated
  using (exists (select 1 from public.profiles where id = auth.uid() and role in ('admin','lead','viewer') and active));
create policy staff_insert on public.ratings for insert to authenticated
  with check (exists (select 1 from public.profiles where id = auth.uid() and role in ('admin','lead') and active));
create policy staff_update on public.ratings for update to authenticated
  using (exists (select 1 from public.profiles where id = auth.uid() and role in ('admin','lead') and active));

create policy staff_select on public.message_templates for select to authenticated
  using (exists (select 1 from public.profiles where id = auth.uid() and role in ('admin','lead','viewer') and active));
create policy admin_insert on public.message_templates for insert to authenticated
  with check (exists (select 1 from public.profiles where id = auth.uid() and role = 'admin' and active));
create policy admin_update on public.message_templates for update to authenticated
  using (exists (select 1 from public.profiles where id = auth.uid() and role = 'admin' and active));

create policy staff_select on public.message_log for select to authenticated
  using (exists (select 1 from public.profiles where id = auth.uid() and role in ('admin','lead','viewer') and active));
create policy staff_insert on public.message_log for insert to authenticated
  with check (exists (select 1 from public.profiles where id = auth.uid() and role in ('admin','lead') and active));

grant select, insert, update, delete on public.delivery_zones to authenticated;
grant select, insert, update, delete on public.riders to authenticated;
grant select, insert, update, delete on public.complaints to authenticated;
grant select, insert, update, delete on public.ratings to authenticated;
grant select, insert, update, delete on public.message_templates to authenticated;
grant select, insert on public.message_log to authenticated;
grant all on public.delivery_zones to service_role;
grant all on public.riders to service_role;
grant all on public.complaints to service_role;
grant all on public.ratings to service_role;
grant all on public.message_templates to service_role;
grant all on public.message_log to service_role;
