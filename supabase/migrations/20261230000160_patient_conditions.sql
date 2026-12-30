-- What a patient tells the doctor about their health. The doctor reads it and phones them.
-- Medical information: only the patient, admin, lead and the care team can read it (not viewer or finance).
create table public.patient_conditions (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  customer_id uuid not null references public.customers(id) on delete cascade,
  condition text not null check (char_length(btrim(condition)) between 3 and 2000),
  consent_at timestamptz not null,
  status text not null default 'waiting' check (status in ('waiting', 'called')),
  called_by uuid references public.profiles(id) on delete set null,
  called_at timestamptz,
  constraint called_has_a_time check ((status = 'called') = (called_at is not null))
);
create index idx_patient_conditions_customer on public.patient_conditions(customer_id, created_at desc);
create index idx_patient_conditions_status on public.patient_conditions(status, created_at);

alter table public.patient_conditions enable row level security;

create policy patient_reads_own on public.patient_conditions for select to authenticated
  using (customer_id = (select p.customer_id from public.profiles p where p.id = (select auth.uid()) and p.role = 'customer' and p.active));
create policy patient_adds_own on public.patient_conditions for insert to authenticated
  with check (customer_id = (select p.customer_id from public.profiles p where p.id = (select auth.uid()) and p.role = 'customer' and p.active));
create policy doctor_reads on public.patient_conditions for select to authenticated
  using ((select public.my_role()) in ('admin', 'lead', 'care'));
create policy doctor_updates on public.patient_conditions for update to authenticated
  using ((select public.my_role()) in ('admin', 'lead', 'care'))
  with check ((select public.my_role()) in ('admin', 'lead', 'care'));

-- Column rights: a patient cannot set the call status, and nobody can rewrite what a patient wrote.
revoke all on public.patient_conditions from anon, authenticated;
grant select on public.patient_conditions to authenticated;
grant insert (customer_id, condition, consent_at) on public.patient_conditions to authenticated;
grant update (status, called_by, called_at) on public.patient_conditions to authenticated;
grant all on public.patient_conditions to service_role;
