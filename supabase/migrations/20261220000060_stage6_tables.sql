-- Stage 6: Health and Member Stack
-- R34: Member health profile
-- R35: Diet guidance
-- R36: AI companion (table structure)
-- R37: Lessons and coaching
-- R38: Membership tiers and households
-- R39: Points and challenges
-- R40: Labs

-- R38: Membership tiers
create table if not exists public.membership_tiers (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  price_monthly numeric(12,2) not null default 0,
  price_annual numeric(12,2) not null default 0,
  inclusions jsonb default '{}',
  discount_pct numeric(5,2) default 0,
  sort_order int default 0,
  active boolean default true
);

insert into public.membership_tiers (name, price_monthly, price_annual, discount_pct, sort_order) values
  ('Standard', 0, 0, 0, 1),
  ('Silver', 500, 5000, 5, 2),
  ('Gold', 1500, 15000, 10, 3),
  ('Platinum', 3000, 30000, 15, 4)
on conflict (name) do nothing;

-- Households
create table if not exists public.households (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  name text not null,
  primary_member_id uuid not null references public.customers(id),
  tier_id uuid references public.membership_tiers(id),
  employer_contract boolean default false,
  employer_name text,
  notes text
);

create table if not exists public.household_members (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  customer_id uuid not null references public.customers(id),
  relationship text,
  joined_at timestamptz default now(),
  unique (household_id, customer_id)
);

-- R34: Health profiles
create table if not exists public.health_profiles (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  customer_id uuid not null references public.customers(id) unique,
  height_cm numeric(5,1),
  weight_kg numeric(5,1),
  bmi numeric(4,1),
  blood_type text,
  conditions text[] default '{}',
  allergies text[] default '{}',
  current_medications text[] default '{}',
  emergency_contact_name text,
  emergency_contact_phone text,
  consent_health boolean default false,
  consent_health_at timestamptz,
  consent_marketing boolean default false,
  consent_marketing_at timestamptz,
  consent_account boolean default false,
  consent_account_at timestamptz,
  wellness_score int,
  last_checkin_at timestamptz
);

-- Health measurements
create table if not exists public.health_measurements (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  customer_id uuid not null references public.customers(id),
  measurement_type text not null check (measurement_type in (
    'blood_pressure','glucose','weight','waist','hba1c','cholesterol','steps','bmi','heart_rate','temperature'
  )),
  value_numeric numeric(10,2),
  value_text text,
  unit text,
  measured_at timestamptz not null default now(),
  source text default 'manual' check (source in ('manual','device','lab')),
  notes text
);

-- Daily check-ins
create table if not exists public.health_checkins (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  customer_id uuid not null references public.customers(id),
  checkin_date date not null default current_date,
  mood int check (mood between 1 and 5),
  energy int check (energy between 1 and 5),
  sleep_hours numeric(3,1),
  water_glasses int,
  exercise_minutes int,
  supplements_taken boolean,
  notes text,
  unique (customer_id, checkin_date)
);

-- Lab results
create table if not exists public.lab_results (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  customer_id uuid not null references public.customers(id),
  lab_name text,
  test_name text not null,
  result_value text,
  result_numeric numeric(10,2),
  unit text,
  reference_range text,
  status text default 'normal' check (status in ('normal','low','high','critical')),
  tested_at date not null,
  document_url text,
  notes text
);

-- Adverse events
create table if not exists public.adverse_events (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  customer_id uuid not null references public.customers(id),
  product_id uuid references public.products(id),
  batch_id uuid references public.batches(id),
  description text not null,
  severity text not null default 'mild' check (severity in ('mild','moderate','severe')),
  action_taken text,
  refills_paused boolean default false,
  reported_to text,
  resolved boolean default false,
  resolved_at timestamptz,
  notes text
);

-- Care notes
create table if not exists public.care_notes (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  customer_id uuid not null references public.customers(id),
  author_id uuid not null references public.profiles(id),
  author_role text not null check (author_role in ('herbalist','nutritionist','clinical_advisor','care_coordinator','health_coach')),
  note_type text not null default 'general' check (note_type in ('general','consultation','follow_up','recommendation','red_flag')),
  content text not null,
  signed boolean default false,
  signed_at timestamptz,
  signed_by text
);

-- R35: Diet guidance
create table if not exists public.diet_templates (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  name text not null,
  description text,
  conditions text[] default '{}',
  meals jsonb default '{}',
  active boolean default true
);

create table if not exists public.food_lists (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customers(id),
  category text not null check (category in ('best','enjoy','limit','avoid')),
  food_name text not null,
  reason text,
  medicine_interaction boolean default false,
  interaction_note text
);

create table if not exists public.meal_logs (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  customer_id uuid not null references public.customers(id),
  meal_type text not null check (meal_type in ('breakfast','lunch','dinner','snack')),
  description text not null,
  photo_url text,
  calories_est int,
  plant_count int default 0,
  logged_at timestamptz default now()
);

-- R36: AI companion chat logs
create table if not exists public.ai_chat_logs (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  customer_id uuid not null references public.customers(id),
  role text not null check (role in ('user','assistant','system')),
  content text not null,
  flagged boolean default false,
  flag_reason text,
  escalated boolean default false,
  escalated_to uuid references public.profiles(id)
);

-- R37: Lessons and coaching
create table if not exists public.lesson_paths (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  name text not null,
  description text,
  duration_days int not null default 90,
  lessons_count int not null default 0,
  active boolean default true
);

create table if not exists public.lessons (
  id uuid primary key default gen_random_uuid(),
  path_id uuid not null references public.lesson_paths(id) on delete cascade,
  day_number int not null,
  title text not null,
  content text not null,
  media_url text,
  sort_order int default 0
);

create table if not exists public.lesson_progress (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  customer_id uuid not null references public.customers(id),
  path_id uuid not null references public.lesson_paths(id),
  lesson_id uuid not null references public.lessons(id),
  completed boolean default false,
  completed_at timestamptz,
  unique (customer_id, lesson_id)
);

create table if not exists public.coach_messages (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  customer_id uuid not null references public.customers(id),
  coach_id uuid references public.profiles(id),
  direction text not null check (direction in ('inbound','outbound')),
  content text not null,
  read_at timestamptz
);

-- R39: Points and challenges
create table if not exists public.points_ledger (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  customer_id uuid not null references public.customers(id),
  points int not null,
  reason text not null,
  related_id uuid,
  related_type text,
  expires_at timestamptz
);

create table if not exists public.challenges (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  name text not null,
  description text,
  points_reward int not null default 0,
  start_date date not null,
  end_date date not null,
  goal_type text not null check (goal_type in ('checkin_streak','steps','meals','plants','custom')),
  goal_value int not null default 1,
  active boolean default true
);

create table if not exists public.challenge_participation (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  customer_id uuid not null references public.customers(id),
  challenge_id uuid not null references public.challenges(id),
  progress int default 0,
  completed boolean default false,
  completed_at timestamptz,
  points_awarded boolean default false,
  unique (customer_id, challenge_id)
);

-- R40: Lab bookings
create table if not exists public.lab_partners (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  location text,
  phone text,
  email text,
  tests_offered text[] default '{}',
  home_collection boolean default false,
  active boolean default true
);

create table if not exists public.lab_bookings (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  customer_id uuid not null references public.customers(id),
  lab_id uuid not null references public.lab_partners(id),
  test_type text not null,
  booking_date date not null,
  booking_time text,
  collection_type text default 'walk_in' check (collection_type in ('walk_in','home')),
  status text not null default 'booked' check (status in ('booked','sample_collected','results_ready','completed','cancelled')),
  result_id uuid references public.lab_results(id),
  notes text
);

-- Indexes
create index if not exists idx_health_profiles_customer on public.health_profiles(customer_id);
create index if not exists idx_health_measurements_customer on public.health_measurements(customer_id);
create index if not exists idx_health_measurements_type on public.health_measurements(measurement_type);
create index if not exists idx_health_checkins_customer on public.health_checkins(customer_id);
create index if not exists idx_lab_results_customer on public.lab_results(customer_id);
create index if not exists idx_adverse_events_customer on public.adverse_events(customer_id);
create index if not exists idx_care_notes_customer on public.care_notes(customer_id);
create index if not exists idx_food_lists_customer on public.food_lists(customer_id);
create index if not exists idx_meal_logs_customer on public.meal_logs(customer_id);
create index if not exists idx_ai_chat_logs_customer on public.ai_chat_logs(customer_id);
create index if not exists idx_lesson_progress_customer on public.lesson_progress(customer_id);
create index if not exists idx_coach_messages_customer on public.coach_messages(customer_id);
create index if not exists idx_points_ledger_customer on public.points_ledger(customer_id);
create index if not exists idx_challenge_participation_customer on public.challenge_participation(customer_id);
create index if not exists idx_lab_bookings_customer on public.lab_bookings(customer_id);

-- RLS for all health tables (restricted access)
do $$
declare
  tbl text;
begin
  for tbl in select unnest(array[
    'membership_tiers','households','household_members',
    'health_profiles','health_measurements','health_checkins','lab_results',
    'adverse_events','care_notes','diet_templates','food_lists','meal_logs',
    'ai_chat_logs','lesson_paths','lessons','lesson_progress','coach_messages',
    'points_ledger','challenges','challenge_participation','lab_partners','lab_bookings'
  ]) loop
    execute format('alter table public.%I enable row level security', tbl);
    execute format('create policy staff_select on public.%I for select to authenticated using (exists (select 1 from public.profiles where id = auth.uid() and role in (''admin'',''lead'',''viewer'') and active))', tbl);
    execute format('create policy staff_insert on public.%I for insert to authenticated with check (exists (select 1 from public.profiles where id = auth.uid() and role in (''admin'',''lead'') and active))', tbl);
    execute format('create policy staff_update on public.%I for update to authenticated using (exists (select 1 from public.profiles where id = auth.uid() and role in (''admin'',''lead'') and active))', tbl);
    execute format('create policy admin_delete on public.%I for delete to authenticated using (exists (select 1 from public.profiles where id = auth.uid() and role = ''admin'' and active))', tbl);
    execute format('grant select, insert, update, delete on public.%I to authenticated', tbl);
    execute format('grant all on public.%I to service_role', tbl);
  end loop;
end $$;
