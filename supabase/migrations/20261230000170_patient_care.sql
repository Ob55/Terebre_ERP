-- Patients pick their conditions from a list, say how they feel, and list the medicine they take.
alter table public.patient_conditions rename column condition to feeling;
alter table public.patient_conditions
  add column conditions text[] not null default '{}' check (cardinality(conditions) <= 20),
  add column medication text check (char_length(medication) <= 1000);
grant insert (conditions, medication) on public.patient_conditions to authenticated;

-- Prescriptions. Never edited: a wrong one is cancelled and written again, so the history stays true.
create table public.prescriptions (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  customer_id uuid not null references public.customers(id) on delete cascade,
  prescribed_by uuid references public.profiles(id) on delete set null,
  doctor_name text not null,
  note text check (char_length(note) <= 1000),
  cancelled_at timestamptz,
  cancelled_by uuid references public.profiles(id) on delete set null
);
create table public.prescription_items (
  id uuid primary key default gen_random_uuid(),
  prescription_id uuid not null references public.prescriptions(id) on delete cascade,
  position int not null,
  product_id uuid not null references public.products(id),
  product_name text not null,                                       -- as it was when prescribed
  dose text not null check (dose ~ '^[1-9]x[1-9]$'),                -- how many x times a day
  days int check (days between 1 and 365),
  instructions text check (char_length(instructions) <= 300)
);
create index idx_prescriptions_customer on public.prescriptions(customer_id, created_at desc);
create index idx_prescription_items_prescription on public.prescription_items(prescription_id);
create index idx_prescription_items_product on public.prescription_items(product_id);

alter table public.prescriptions enable row level security;
alter table public.prescription_items enable row level security;
create policy patient_reads_own on public.prescriptions for select to authenticated
  using (customer_id = (select p.customer_id from public.profiles p where p.id = (select auth.uid()) and p.role = 'customer' and p.active));
create policy doctor_reads on public.prescriptions for select to authenticated
  using ((select public.my_role()) in ('admin', 'lead', 'care'));
-- Follows whatever the reader may see in prescriptions.
create policy read_with_prescription on public.prescription_items for select to authenticated
  using (exists (select 1 from public.prescriptions p where p.id = prescription_id));
revoke all on public.prescriptions, public.prescription_items from anon, authenticated;
grant select on public.prescriptions, public.prescription_items to authenticated;
grant all on public.prescriptions, public.prescription_items to service_role;

-- Writing goes through these two functions only.
create function public.create_prescription(p_customer uuid, p_note text, p_items jsonb) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_id uuid; v_name text; v_product text; i record; n int := 0;
begin
  if coalesce(public.my_role() in ('admin', 'lead', 'care'), false) is not true then raise exception 'Permission denied' using errcode = '42501'; end if;
  if jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items) not between 1 and 20 then raise exception 'Add at least one product.'; end if;
  if not exists (select 1 from public.customers where id = p_customer) then raise exception 'Patient not found.'; end if;
  select coalesce(nullif(trim(full_name), ''), 'Terebra care team') into v_name from public.profiles where id = auth.uid();
  insert into public.prescriptions (customer_id, prescribed_by, doctor_name, note)
  values (p_customer, auth.uid(), v_name, nullif(trim(p_note), '')) returning id into v_id;
  for i in select * from jsonb_to_recordset(p_items) as x(product_id uuid, dose text, days int, instructions text) loop
    n := n + 1;
    select name || coalesce(', ' || nullif(trim(pack_size), ''), '') into v_product from public.products where id = i.product_id and active;
    if not found then raise exception 'Choose a product on every line.'; end if;
    insert into public.prescription_items (prescription_id, position, product_id, product_name, dose, days, instructions)
    values (v_id, n, i.product_id, v_product, i.dose, i.days, nullif(trim(i.instructions), ''));
  end loop;
  return v_id;
end $$;
create function public.cancel_prescription(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if coalesce(public.my_role() in ('admin', 'lead', 'care'), false) is not true then raise exception 'Permission denied' using errcode = '42501'; end if;
  update public.prescriptions set cancelled_at = now(), cancelled_by = auth.uid() where id = p_id and cancelled_at is null;
end $$;

-- A signed-in patient's order from the portal shop. Paid to the Paybill and confirmed by its M-Pesa code, exactly
-- like a website order (source 'web'), but always for their own customer record. The server passes that record.
create function public.create_patient_order(p_customer uuid, p_key uuid, p_notes text, p_items jsonb) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_so uuid; v_owner uuid; v_lines jsonb := '[]'; v_total numeric := 0; v_avail numeric; i record; prod public.products; r jsonb;
begin
  if not public.is_trusted() then raise exception 'Permission denied' using errcode = '42501'; end if;
  perform pg_advisory_xact_lock(hashtextextended(p_key::text, 0));
  select id, customer_id into v_so, v_owner from public.sales_orders where web_key = p_key;
  if found then
    if v_owner <> p_customer then raise exception 'SHOP:not_found'; end if;
    return v_so;
  end if;
  if (select count(*) from public.sales_orders where customer_id = p_customer and source = 'web' and status = 'open' and expires_at > now()
        and exists (select 1 from public.invoices v where v.so_id = sales_orders.id and v.status not in ('paid', 'void'))) >= 3 then
    raise exception 'SHOP:too_many_orders';
  end if;
  if jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items) not between 1 and 30 then raise exception 'SHOP:empty'; end if;
  -- Lock the products in a fixed order, so two shoppers cannot both take the last pack.
  for i in select x.product_id, sum(x.qty) as qty, min(x.qty) as least from jsonb_to_recordset(p_items) as x(product_id uuid, qty int)
            group by x.product_id order by x.product_id loop
    select * into prod from public.products where id = i.product_id for update;
    if not found or not prod.active or prod.sell_price <= 0 then raise exception 'SHOP:unavailable:%', coalesce(prod.name, ''); end if;
    if i.qty is null or i.least < 1 or i.qty > 10 then raise exception 'SHOP:quantity'; end if;
    select available into v_avail from public.v_stock where product_id = prod.id;
    if coalesce(v_avail, 0) < i.qty then raise exception 'SHOP:out_of_stock:%', prod.name; end if;
    v_total := v_total + i.qty * prod.sell_price;
    v_lines := v_lines || jsonb_build_object('product_id', prod.id, 'qty', i.qty,
      'description', prod.name || coalesce(', ' || nullif(trim(prod.pack_size), ''), ''));
  end loop;
  if v_total > 250000 then raise exception 'SHOP:too_large'; end if;     -- M-Pesa limit per transaction
  r := public.create_sales_order(jsonb_build_object('customer_id', p_customer, 'notes', p_notes, 'lines', v_lines));
  v_so := (r ->> 'so_id')::uuid;
  update public.sales_orders set source = 'web', web_key = p_key, expires_at = now() + interval '24 hours' where id = v_so;
  return v_so;
end $$;

revoke all on function public.create_prescription(uuid, text, jsonb), public.cancel_prescription(uuid),
  public.create_patient_order(uuid, uuid, text, jsonb) from public, anon, authenticated;
grant execute on function public.create_prescription(uuid, text, jsonb), public.cancel_prescription(uuid) to authenticated, service_role;
grant execute on function public.create_patient_order(uuid, uuid, text, jsonb) to service_role;
