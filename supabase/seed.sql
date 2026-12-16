-- Terebra ERP local seed. Demo password for every user: Terebra123!

-- Supplier
insert into public.suppliers (id, name, contact_person, phone, email, terms_days, payment_details)
values ('11111111-1111-1111-1111-111111111111', 'Dr Jack Githae', 'Dr Jack Githae', '0700000001',
        'githae@terebra.local', 30, 'Bank details to be confirmed');

-- Settings (paybill is a placeholder until production credentials arrive)
insert into public.settings (id, company_name, address, phone, email, kra_pin, paybill_no, default_supplier_id, invoice_footer)
values (1, 'Terebra Agri Services Limited', 'Nairobi, Kenya', '0700000000', 'accounts@terebra.local',
        'P000000000X', '600000', '11111111-1111-1111-1111-111111111111',
        'Pay via M-Pesa Paybill. Use the invoice number as the account number.');

-- Demo users, one per role
do $$
declare
  u record;
begin
  for u in select * from (values
    ('a0000000-0000-0000-0000-000000000001'::uuid, 'admin@terebra.local',    'Demo Admin',    'admin',    null::uuid),
    ('a0000000-0000-0000-0000-000000000002'::uuid, 'lead@terebra.local',     'Demo Lead',     'lead',     null::uuid),
    ('a0000000-0000-0000-0000-000000000003'::uuid, 'viewer@terebra.local',   'Demo Viewer',   'viewer',   null::uuid),
    ('a0000000-0000-0000-0000-000000000004'::uuid, 'supplier@terebra.local', 'Githae Team',   'supplier', '11111111-1111-1111-1111-111111111111'::uuid)
  ) as t(id, email, full_name, app_role, supplier_id)
  loop
    insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
                            raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
                            confirmation_token, email_change, email_change_token_new, recovery_token)
    values ('00000000-0000-0000-0000-000000000000', u.id, 'authenticated', 'authenticated', u.email,
            extensions.crypt('Terebra123!', extensions.gen_salt('bf')), now(),
            jsonb_build_object('provider', 'email', 'providers', array['email'],
                               'app_role', u.app_role, 'supplier_id', u.supplier_id),
            jsonb_build_object('full_name', u.full_name), now(), now(), '', '', '', '');
    insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
    values (gen_random_uuid(), u.id, u.id::text,
            jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true),
            'email', now(), now(), now());
  end loop;
end $$;

-- Products in three lines (sample prices; replace with the real price list)
insert into public.products (sku, name, line, unit, pack_size, type, cost_price, sell_price, low_stock_level) values
  ('HT-TONIC-100', 'Tonic Tea',            'Herbal teas', 'pack',   '100 g', 'stock', 350, 600, 20),
  ('HT-DIGEST-100','Digestive Herbal Tea', 'Herbal teas', 'pack',   '100 g', 'stock', 380, 650, 20),
  ('HT-SLEEP-50',  'Sleep Blend Tea',      'Herbal teas', 'pack',   '50 g',  'stock', 250, 450, 15),
  ('CA-RAW-500',   'Raw Cashew Nuts',      'Cashew',      'pack',   '500 g', 'stock', 700, 1100, 10),
  ('CA-ROAST-250', 'Roasted Cashew',       'Cashew',      'pack',   '250 g', 'stock', 450, 750, 10),
  ('FL-MILLET-1K', 'Millet Flour',         'Flours',      'pack',   '1 kg',  'stock', 150, 250, 30),
  ('FL-SORG-1K',   'Sorghum Flour',        'Flours',      'pack',   '1 kg',  'stock', 140, 230, 30);

-- Opening stock
insert into public.stock_movements (product_id, qty, type, reason, is_manual, manual_reason)
select id, 50, 'opening', 'Opening stock (demo)', true, 'Demo seed'
  from public.products;

-- Demo customers and a custom mix
insert into public.customers (full_name, phone, email, location, type) values
  ('Jane Wanjiru',      '0712345678', 'jane@example.com', 'Nairobi', 'individual'),
  ('Afya Bora Clinic',  '0723456789', null,               'Thika',   'clinic');

insert into public.custom_mixes (name, recipe_text, customer_id, default_price)
select 'Joint Support Mix', 'Turmeric, ginger, moringa: equal parts. 100 g packs.', id, 900
  from public.customers where full_name = 'Afya Bora Clinic';
