-- !! DO NOT RUN ON HOSTED: the live database was cleared for real data on 2026-12-18. Local demos only.
-- Terebra ERP demo data for team previews. Run as postgres with:  psql "<db url>" -v admin=<admin user uuid> -f supabase/demo-data.sql
-- Every row goes through the real business functions (as that Admin), backdated over the last ~10 weeks.
-- Everything is marked "Demo data" so it can be found and cleared before go-live.
-- Phone numbers are in the 0700 000 xxx range and emails use example.com.

\set ON_ERROR_STOP on
begin;
select set_config('request.jwt.claims', json_build_object('sub', :'admin', 'role', 'authenticated')::text, true);

do $$
declare
  t date := public.today_eat();
  r record; v jsonb; i int; n int; d date; c uuid; prod uuid; amt numeric; po uuid; grn jsonb; si jsonb;
  githae uuid; millers uuid; coast uuid; code text; pay uuid; inv record;
  custs uuid[]; prods uuid[]; reason constant text := 'Demo data';
begin
  perform setseed(0.42);

  -- Suppliers ---------------------------------------------------------------------------------------------
  insert into public.suppliers (name, contact_person, phone, email, terms_days, payment_details)
  values ('Dr Jack Githae Herbals', 'Dr Jack Githae', '0700000101', 'githae@example.com', 30, 'Equity Bank, A/C 0000000000 (demo)')
  returning id into githae;
  insert into public.suppliers (name, contact_person, phone, email, terms_days, payment_details)
  values ('Kiambu Millers Ltd', 'Grace Njeri', '0700000102', 'orders@kiambu-millers.example.com', 14, 'KCB, A/C 0000000001 (demo)')
  returning id into millers;
  insert into public.suppliers (name, contact_person, phone, email, terms_days, payment_details)
  values ('Coast Cashew Processors', 'Salim Omar', '0700000103', 'sales@coastcashew.example.com', 21, 'Co-op Bank, A/C 0000000002 (demo)')
  returning id into coast;

  update public.settings set default_supplier_id = coalesce(default_supplier_id, githae),
    paybill_no = coalesce(paybill_no, '600977'), address = coalesce(address, 'Nairobi, Kenya'),
    invoice_footer = coalesce(invoice_footer, 'Pay via M-Pesa Paybill. Use the invoice number as the account number.')
  where id = 1;

  -- Products -----------------------------------------------------------------------------------------------
  insert into public.products (sku, name, line, unit, pack_size, type, cost_price, sell_price, low_stock_level) values
    ('HT-TONIC-100',  'Tonic Tea',            'Herbal teas', 'pack', '100 g', 'stock', 350, 600, 20),
    ('HT-DIGEST-100', 'Digestive Herbal Tea', 'Herbal teas', 'pack', '100 g', 'stock', 380, 650, 20),
    ('HT-SLEEP-50',   'Sleep Blend Tea',      'Herbal teas', 'pack', '50 g',  'stock', 250, 450, 15),
    ('HT-MORINGA-200','Moringa Leaf Powder',  'Herbal teas', 'pack', '200 g', 'stock', 300, 550, 15),
    ('CA-RAW-500',    'Raw Cashew Nuts',      'Cashew',      'pack', '500 g', 'stock', 700, 1100, 10),
    ('CA-ROAST-250',  'Roasted Cashew',       'Cashew',      'pack', '250 g', 'stock', 450, 750, 10),
    ('CA-HONEY-250',  'Honey Roasted Cashew', 'Cashew',      'pack', '250 g', 'stock', 500, 850, 10),
    ('FL-MILLET-1K',  'Millet Flour',         'Flours',      'pack', '1 kg',  'stock', 150, 250, 30),
    ('FL-SORG-1K',    'Sorghum Flour',        'Flours',      'pack', '1 kg',  'stock', 140, 230, 30),
    ('FL-BAOBAB-500', 'Baobab Fruit Powder',  'Flours',      'pack', '500 g', 'stock', 420, 700, 12)
  on conflict (sku) do nothing;
  select array_agg(id order by sku) into prods from public.products where type = 'stock' and active;

  -- Opening stock (generous for the fast movers, tight for two lines so low-stock alerts show)
  insert into public.stock_movements (product_id, qty, type, reason, is_manual, manual_reason, txn_date)
  select id, case when sku in ('CA-HONEY-250', 'FL-BAOBAB-500') then 40 else 260 end,
         'opening', 'Opening stock', true, reason, t - 75
    from public.products where id = any(prods);

  -- Customers ----------------------------------------------------------------------------------------------
  insert into public.customers (full_name, phone, email, location, type, notes) values
    ('Jane Wanjiru',              '0700000201', 'jane.wanjiru@example.com', 'Nairobi, Kilimani', 'individual', reason),
    ('Afya Bora Clinic',          '0700000202', 'accounts@afyabora.example.com', 'Thika',     'clinic',     reason),
    ('Mama Mboga Organics',       '0700000203', null,                          'Nairobi, Gikomba', 'retailer', reason),
    ('Peter Otieno',              '0700000204', 'p.otieno@example.com',        'Kisumu',     'individual', reason),
    ('Uzima Wellness Centre',     '0700000205', 'hello@uzima.example.com',     'Nakuru',     'clinic',     reason),
    ('Naivas Supermarket Westlands (demo)', '0700000206', 'buyer@naivas.example.com', 'Nairobi, Westlands', 'retailer', reason),
    ('Faith Chebet',              '0700000207', null,                          'Eldoret',    'individual', reason),
    ('Green Leaf Health Shop',    '0700000208', 'greenleaf@example.com',       'Nyeri',      'retailer',   reason),
    ('Dr Amina Hassan',           '0700000209', 'amina.hassan@example.com',    'Mombasa',    'clinic',     reason),
    ('Kevin Mutua',               '0700000210', null,                          'Machakos',   'individual', reason),
    ('Shalom Herbal Pharmacy',    '0700000211', 'shalom@example.com',          'Kiambu',     'retailer',   reason),
    ('Lucy Akinyi',               '0700000212', 'lucy.akinyi@example.com',     'Nairobi, South B', 'individual', reason),
    ('Tumaini Medical Centre',    '0700000213', 'procurement@tumaini.example.com', 'Meru',   'clinic',     reason),
    ('Brian Kiprono',             '0700000214', null,                          'Kericho',    'individual', reason),
    ('Riverside Grocers',         '0700000215', 'riverside@example.com',       'Nairobi, Parklands', 'retailer', reason),
    ('Esther Nyambura',           '0700000216', null,                          'Murang''a',  'individual', reason);
  select array_agg(id order by customer_no) into custs from public.customers where notes = reason;

  -- Sales: ~70 orders over 10 weeks, busier recently -------------------------------------------------------
  for i in 1..72 loop
    d := t - (70 - floor(power(random(), 0.8) * 70))::int;      -- skews toward recent dates
    c := custs[1 + floor(random() * array_length(custs, 1))::int];
    n := 1 + floor(random() * 3)::int;
    v := '[]'::jsonb;
    for r in select id from public.products where id = any(prods) order by random() limit n loop
      v := v || jsonb_build_array(jsonb_build_object('product_id', r.id, 'qty', 2 + floor(random() * 10)::int));
    end loop;
    v := public.create_sales_order(jsonb_build_object('customer_id', c, 'lines', v,
           'is_manual', true, 'manual_reason', reason, 'txn_date', d));
    if d < t - 2 or random() < 0.5 then
      perform public.deliver_so((v ->> 'so_id')::uuid, (d + 1)::timestamptz + interval '10 hours');
    end if;

    -- Customer pays by M-Pesa: most in full a few days later, some partly, some not yet.
    amt := (select total from public.invoices where id = (v ->> 'invoice_id')::uuid);
    if d < t - 3 and random() < 0.8 or d >= t - 3 and random() < 0.35 then
      if random() < 0.15 then amt := round(amt * 0.5, -1); end if;
      code := 'S' || chr(65 + floor(random() * 26)::int) || upper(substr(md5(random()::text), 1, 8));
      insert into public.payments (source, method, mpesa_trans_id, msisdn, payer_name, amount, bill_ref, received_at,
                                   is_manual, manual_reason, txn_date)
      select 'manual', 'mpesa', code, cu.phone, upper(split_part(cu.full_name, ' ', 1)), amt, v ->> 'invoice_no',
             least((d + floor(random() * 6)::int)::timestamptz + interval '9 hours' + random() * interval '9 hours', now()),
             true, reason, least(d + 3, t)
        from public.customers cu where cu.id = c
      returning id into pay;
      perform public.match_payment(pay);
    end if;
  end loop;

  -- Two payments that came in with a wrong account number (shows the Unmatched queue)
  insert into public.payments (source, method, mpesa_trans_id, msisdn, payer_name, amount, bill_ref, received_at, raw)
  values ('mpesa', 'mpesa', 'SL' || upper(substr(md5('u1'), 1, 8)), '254700000299', 'JOHN', 1350, 'TEA ORDER', now() - interval '20 hours', '{"demo": true}'),
         ('mpesa', 'mpesa', 'SM' || upper(substr(md5('u2'), 1, 8)), '254700000298', 'MARY', 2200, '12345',     now() - interval '3 hours',  '{"demo": true}');

  -- Purchasing --------------------------------------------------------------------------------------------
  -- 1. Closed: flours from Kiambu Millers, received, invoiced and paid.
  v := public.save_purchase_order(jsonb_build_object('supplier_id', millers, 'notes', 'Monthly flour restock',
         'is_manual', true, 'manual_reason', reason, 'txn_date', t - 50,
         'lines', (select jsonb_agg(jsonb_build_object('product_id', id, 'qty', 120)) from public.products where line = 'Flours' and sku like 'FL-%' and sku <> 'FL-BAOBAB-500')));
  po := (v ->> 'id')::uuid;
  perform public.set_po_status(po, 'submitted'); perform public.set_po_status(po, 'accepted');
  grn := public.post_grn(jsonb_build_object('po_id', po, 'is_manual', true, 'manual_reason', reason, 'txn_date', t - 44,
           'received_at', (t - 44)::timestamptz + interval '11 hours',
           'lines', (select jsonb_agg(jsonb_build_object('po_line_id', id, 'qty', qty)) from public.po_lines where po_id = po)));
  si := public.submit_supplier_invoice(jsonb_build_object('po_id', po, 'supplier_ref', 'KM-INV-2207', 'invoice_date', t - 44,
          'is_manual', true, 'manual_reason', reason,
          'lines', (select jsonb_agg(jsonb_build_object('po_line_id', id, 'qty', qty)) from public.po_lines where po_id = po)));
  perform public.set_supplier_invoice_status((si ->> 'id')::uuid, 'approved');
  insert into public.supplier_payments (supplier_invoice_id, supplier_id, amount, paid_at, method, reference, is_manual, manual_reason, txn_date)
  select id, supplier_id, total, t - 32, 'bank', 'EFT-DEMO-0001', true, reason, t - 32 from public.supplier_invoices where id = (si ->> 'id')::uuid;
  perform public.set_po_status(po, 'closed');

  -- 2. Received: cashew from Coast, invoiced, half paid.
  v := public.save_purchase_order(jsonb_build_object('supplier_id', coast, 'notes', 'Cashew for December demand',
         'is_manual', true, 'manual_reason', reason, 'txn_date', t - 28,
         'lines', (select jsonb_agg(jsonb_build_object('product_id', id, 'qty', 80)) from public.products where line = 'Cashew')));
  po := (v ->> 'id')::uuid;
  perform public.set_po_status(po, 'submitted'); perform public.set_po_status(po, 'accepted');
  perform public.post_grn(jsonb_build_object('po_id', po, 'is_manual', true, 'manual_reason', reason, 'txn_date', t - 20,
           'lines', (select jsonb_agg(jsonb_build_object('po_line_id', id, 'qty', qty)) from public.po_lines where po_id = po)));
  si := public.submit_supplier_invoice(jsonb_build_object('po_id', po, 'supplier_ref', 'CCP/1184', 'invoice_date', t - 20,
          'is_manual', true, 'manual_reason', reason,
          'lines', (select jsonb_agg(jsonb_build_object('po_line_id', id, 'qty', qty)) from public.po_lines where po_id = po)));
  perform public.set_supplier_invoice_status((si ->> 'id')::uuid, 'approved');
  insert into public.supplier_payments (supplier_invoice_id, supplier_id, amount, paid_at, method, reference, is_manual, manual_reason, txn_date)
  select id, supplier_id, round(total / 2, 0), t - 6, 'bank', 'EFT-DEMO-0002', true, reason, t - 6 from public.supplier_invoices where id = (si ->> 'id')::uuid;

  -- 3. In production: herbal teas from Githae.
  v := public.save_purchase_order(jsonb_build_object('supplier_id', githae, 'required_date', t + 10, 'notes', 'Tea restock before the holidays',
         'lines', (select jsonb_agg(jsonb_build_object('product_id', id, 'qty', 150)) from public.products where line = 'Herbal teas')));
  po := (v ->> 'id')::uuid;
  perform public.set_po_status(po, 'submitted'); perform public.set_po_status(po, 'accepted'); perform public.set_po_status(po, 'in_production');

  -- 4. Submitted, waiting on the supplier: baobab powder (it is running low).
  v := public.save_purchase_order(jsonb_build_object('supplier_id', millers, 'required_date', t + 7,
         'lines', (select jsonb_agg(jsonb_build_object('product_id', id, 'qty', 60)) from public.products where sku = 'FL-BAOBAB-500')));
  perform public.set_po_status((v ->> 'id')::uuid, 'submitted');

  -- 5. Ready for collection: honey cashew.
  v := public.save_purchase_order(jsonb_build_object('supplier_id', coast, 'required_date', t + 2,
         'lines', (select jsonb_agg(jsonb_build_object('product_id', id, 'qty', 50)) from public.products where sku = 'CA-HONEY-250')));
  po := (v ->> 'id')::uuid;
  perform public.set_po_status(po, 'submitted'); perform public.set_po_status(po, 'accepted'); perform public.set_po_status(po, 'ready');

  -- 6. A draft being prepared.
  perform public.save_purchase_order(jsonb_build_object('supplier_id', githae, 'notes', 'Draft: sleep blend trial batch',
         'lines', (select jsonb_agg(jsonb_build_object('product_id', id, 'qty', 40)) from public.products where sku = 'HT-SLEEP-50')));

  perform public.mark_overdue();
end $$;

select 'customers' as kind, count(*) from public.customers union all
select 'invoices', count(*) from public.invoices union all
select 'payments', count(*) from public.payments union all
select 'purchase orders', count(*) from public.purchase_orders union all
select 'overdue invoices', count(*) from public.invoices where status = 'overdue';
select * from public.v_dashboard;
