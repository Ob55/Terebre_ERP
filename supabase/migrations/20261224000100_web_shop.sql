-- Online shop on terebra.africa/shop: guest orders paid by M-Pesa prompt.

-- The main switch. A tea is on sale only when this is on AND the product itself is
-- sell_online, cleared_for_sale and has its KEBS permit number.
alter table public.settings add column if not exists shop_open boolean not null default false;

alter table public.sales_orders
  add column if not exists web_key uuid unique,             -- made by the browser: idempotency key and private order link
  add column if not exists web_prompt_at timestamptz,       -- last claim to send a prompt (stops double prompts)
  add column if not exists web_checked_at timestamptz;      -- last claim to ask Safaricom for a status

create index if not exists sales_orders_web_expiry_idx on public.sales_orders (expires_at)
  where source = 'web' and status = 'open';

-- p: {web_key, name, phone, email?, notes, items: [{sku, label, qty}]}
-- Prices always come from products. Errors the shop shows start with "SHOP:".
create or replace function public.create_web_order(p jsonb) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_key uuid := (p ->> 'web_key')::uuid;
  v_phone text := public.normalize_phone(p ->> 'phone');
  v_so uuid; v_cust uuid; v_lines jsonb := '[]'; v_total numeric := 0; v_avail numeric;
  i record; prod public.products; r jsonb;
begin
  if not public.is_trusted() then raise exception 'Permission denied' using errcode = '42501'; end if;
  if v_key is null then raise exception 'web_key is required'; end if;

  -- The same key twice (double click, retry) is the same order.
  perform pg_advisory_xact_lock(hashtextextended(v_key::text, 0));
  select id into v_so from public.sales_orders where web_key = v_key;
  if found then return v_so; end if;

  if not (select shop_open from public.settings where id = 1) then raise exception 'SHOP:closed'; end if;
  if jsonb_array_length(coalesce(p -> 'items', '[]')) = 0 then raise exception 'SHOP:empty'; end if;

  -- Lock the products in a fixed order, so two shoppers cannot both take the last pack.
  for i in select x.sku, x.label, x.qty
             from jsonb_to_recordset(p -> 'items') as x(sku text, label text, qty int) order by x.sku loop
    select * into prod from public.products where sku = i.sku for update;
    if not found or not prod.active or not coalesce(prod.sell_online, false)
       or not coalesce(prod.cleared_for_sale, false) or coalesce(trim(prod.kebs_permit_ref), '') = ''
       or prod.sell_price <= 0 then
      raise exception 'SHOP:unavailable:%', i.label;
    end if;
    if i.qty is null or i.qty < 1 or i.qty > 10 then raise exception 'SHOP:quantity'; end if;
    select available into v_avail from public.v_stock where product_id = prod.id;
    if coalesce(v_avail, 0) < i.qty then raise exception 'SHOP:out_of_stock:%', i.label; end if;
    v_total := v_total + i.qty * prod.sell_price;
    v_lines := v_lines || jsonb_build_object('product_id', prod.id, 'description', i.label, 'qty', i.qty);
  end loop;
  if v_total > 250000 then raise exception 'SHOP:too_large'; end if;  -- M-Pesa limit per transaction

  -- Anyone can type any phone number, so an existing customer's details are never changed, and a
  -- customer holding credit is not reused (create_sales_order would spend it on this order). Nor is one
  -- with a portal login: portal phone numbers are not verified, so somebody who registered with this
  -- number would see the order. Needs profiles.customer_id (20261221000095_customer_portal.sql).
  select c.id into v_cust from public.customers c
   where c.phone = v_phone and c.active
     and coalesce((select sum(amount) from public.customer_credits where customer_id = c.id), 0) <= 0
     and not exists (select 1 from public.profiles where customer_id = c.id)
   order by c.created_at limit 1;
  if v_cust is null then
    insert into public.customers (full_name, phone, email, notes)
    values (p ->> 'name', v_phone, nullif(p ->> 'email', ''), 'Created by the online shop') returning id into v_cust;
  end if;

  r := public.create_sales_order(jsonb_build_object('customer_id', v_cust, 'notes', p ->> 'notes', 'lines', v_lines));
  v_so := (r ->> 'so_id')::uuid;
  update public.sales_orders set source = 'web', web_key = v_key, expires_at = now() + interval '2 hours' where id = v_so;
  return v_so;
end $$;

-- Cancel web orders nobody paid for, freeing their stock. An order whose last prompt has no result
-- yet is left for a day, so a payment on its way is not orphaned.
create or replace function public.expire_web_orders() returns int
language plpgsql security definer set search_path = public as $$
declare o record; n int := 0;
begin
  if not public.is_trusted() then raise exception 'Permission denied' using errcode = '42501'; end if;
  for o in
    select so.id from public.sales_orders so
     where so.source = 'web' and so.status = 'open' and so.expires_at < now()
       and exists (select 1 from public.invoices i where i.so_id = so.id and i.status <> 'void' and i.amount_paid = 0)
       and not exists (select 1 from public.stk_requests k join public.invoices i on i.id = k.invoice_id
                        where i.so_id = so.id
                          and (k.status = 'success' or (k.status = 'sent' and k.created_at > now() - interval '1 day')))
     for update of so skip locked
  loop
    perform public.cancel_sales_order(o.id, 'Online order not paid in time');
    n := n + 1;
  end loop;
  return n;
end $$;

revoke all on function public.create_web_order(jsonb), public.expire_web_orders() from public, anon, authenticated;
grant execute on function public.create_web_order(jsonb), public.expire_web_orders() to service_role;
