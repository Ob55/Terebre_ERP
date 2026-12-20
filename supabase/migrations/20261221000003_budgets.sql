-- Budget tracking and cost centres for PRD 6.20
create table if not exists public.cost_centres (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  type text not null default 'general' check (type in ('product_line','project','event','zone','general')),
  owner uuid references public.profiles(id),
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.budgets (
  id uuid primary key default gen_random_uuid(),
  month date not null,
  category_id uuid references public.expense_categories(id),
  cost_centre_id uuid references public.cost_centres(id),
  amount numeric(12,2) not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(month, category_id, cost_centre_id)
);

alter table public.cost_centres enable row level security;
alter table public.budgets enable row level security;

create policy "staff_read_cc" on public.cost_centres for select to authenticated
  using (exists (select 1 from public.profiles where id = auth.uid() and role in ('admin','lead','viewer') and active));
create policy "admin_write_cc" on public.cost_centres for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy "staff_read_budgets" on public.budgets for select to authenticated
  using (exists (select 1 from public.profiles where id = auth.uid() and role in ('admin','lead','viewer') and active));
create policy "admin_write_budgets" on public.budgets for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

grant select on public.cost_centres to authenticated;
grant insert, update, delete on public.cost_centres to authenticated;
grant select on public.budgets to authenticated;
grant insert, update, delete on public.budgets to authenticated;
