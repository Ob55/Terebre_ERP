-- The customer journey plan of 31 Dec 2026: pick a goal, tell us a little, call or WhatsApp, see your plan and pay, receive it.

-- Step 1 to 3: one request to the care team now carries the goals, who the care is for, and how to reach them.
alter table public.patient_conditions
  add column goals text[] not null default '{}' check (cardinality(goals) <= 12),
  add column allergies text check (char_length(allergies) <= 500),
  add column care_for text not null default 'me' check (care_for in ('me', 'other')),
  add column person_name text check (char_length(person_name) <= 150),
  add column person_age int check (person_age between 0 and 120),
  add column relationship text check (char_length(relationship) <= 60),
  add column guardian_consent boolean not null default false,
  add column contact_by text not null default 'call' check (contact_by in ('call', 'whatsapp')),
  add column contact_time text check (contact_time in ('morning', 'midday', 'afternoon')),
  add column tries int not null default 0 check (tries between 0 and 20),
  add column last_try_at timestamptz,
  -- Safety check: the warning signs they ticked. Nothing is sold until the care team clears them.
  add column warning_signs text[] not null default '{}' check (cardinality(warning_signs) <= 30),
  add column cleared_at timestamptz,
  add column cleared_by uuid references public.profiles(id) on delete set null,
  add constraint someone_else_is_named check (care_for = 'me' or (person_name is not null and person_age is not null));
grant update (tries, last_try_at, cleared_at, cleared_by) on public.patient_conditions to authenticated;

create function public.clinic_first(p_customer uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.patient_conditions where customer_id = p_customer and cardinality(warning_signs) > 0 and cleared_at is null)
$$;
revoke all on function public.clinic_first(uuid) from public, anon, authenticated;
grant execute on function public.clinic_first(uuid) to service_role;

-- The clinic-first list. Empty until the herbalist or doctor writes it: nobody else should invent it.
create table public.care_rules (
  id int primary key default 1 check (id = 1),
  warning_signs text[] not null default '{}' check (cardinality(warning_signs) <= 30),
  updated_at timestamptz not null default now(),
  updated_by uuid references public.profiles(id) on delete set null
);
insert into public.care_rules (id) values (1);
alter table public.care_rules enable row level security;
create policy care_reads on public.care_rules for select to authenticated using ((select public.my_role()) in ('admin', 'lead', 'care'));
create policy care_updates on public.care_rules for update to authenticated
  using ((select public.my_role()) in ('admin', 'lead', 'care')) with check ((select public.my_role()) in ('admin', 'lead', 'care'));
revoke all on public.care_rules from anon, authenticated;
grant select, update (warning_signs, updated_at, updated_by) on public.care_rules to authenticated;
grant all on public.care_rules to service_role;

-- Agreed decision 11: health information is for the care team. The doctor could not read these; the viewer could.
drop policy if exists staff_select on public.health_profiles;
create policy staff_select on public.health_profiles for select to authenticated using ((select public.my_role()) in ('admin', 'lead', 'care'));
drop policy if exists staff_select on public.formulation_requests;
create policy staff_select on public.formulation_requests for select to authenticated using ((select public.my_role()) in ('admin', 'lead', 'care'));
