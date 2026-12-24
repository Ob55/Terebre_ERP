-- A KES 1 item for checking website payments end to end. The shop offers it only to someone holding the
-- private test link from Settings, so the "permit" says what it is: it is not a tea and is never on public sale.
insert into public.products (sku, name, line, unit, sell_price, active, sell_online, cleared_for_sale, kebs_permit_ref)
select 'TEST-KES-1', 'Website payment test (not for sale)', line, unit, 1, true, true, true, 'TEST ITEM - NOT A PRODUCT'
  from public.products where sku = 'TRB-HT-007-060G-P01'
on conflict (sku) do nothing;

insert into public.stock_movements (product_id, qty, type, reason)
select id, 100, 'adjustment', 'Website payment test item' from public.products p
 where sku = 'TEST-KES-1' and not exists (select 1 from public.stock_movements m where m.product_id = p.id);
