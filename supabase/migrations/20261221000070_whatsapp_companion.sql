-- WhatsApp assistant messages (6.18.14)
create table if not exists public.whatsapp_messages (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid references public.customers(id),
  phone text not null,
  direction text not null default 'inbound' check (direction in ('inbound','outbound')),
  body text not null,
  intent text,
  handled_by text default 'bot' check (handled_by in ('bot','agent')),
  created_at timestamptz not null default now()
);
alter table public.whatsapp_messages enable row level security;
do $$ begin
  if not exists (select 1 from pg_policies where policyname = 'staff_wa_messages' and tablename = 'whatsapp_messages') then
    create policy "staff_wa_messages" on public.whatsapp_messages for all to authenticated using (public.is_staff());
  end if;
end $$;
create index if not exists idx_wa_messages_customer on public.whatsapp_messages(customer_id);
create index if not exists idx_wa_messages_phone on public.whatsapp_messages(phone);
