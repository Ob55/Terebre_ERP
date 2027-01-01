-- Add image and description to products for the customer shop.
alter table public.products add column if not exists image_url text;
alter table public.products add column if not exists description text;

-- Set images for existing products (matched by SKU prefix).
update public.products set image_url = '/products/amani-calm-jar.jpg',     description = 'Heart & Circulation Herbal Tonic Tea' where sku like 'TRB-HT-005%';
update public.products set image_url = '/products/imara-move-jar.jpg',     description = 'Joint Comfort Herbal Tonic Tea' where sku like 'TRB-HT-001%';
update public.products set image_url = '/products/mizani-balance-jar.jpg', description = 'Blood Sugar Balance Herbal Tonic Tea' where sku like 'TRB-HT-002%';
update public.products set image_url = '/products/moto-spark-jar.jpg',     description = 'Vitality Herbal Tonic Tea' where sku like 'TRB-HT-003%';
update public.products set image_url = '/products/pumzi-fresh-jar.jpg',    description = 'Easy Breathing Herbal Tonic Tea' where sku like 'TRB-HT-006%';
update public.products set image_url = '/products/safi-renew-jar.jpg',     description = 'Detox Herbal Tonic Tea' where sku like 'TRB-HT-007%';
update public.products set image_url = '/products/shujaa-mens-tonic-jar.jpg', description = 'Men''s Prostate Wellness Herbal Tonic Tea' where sku like 'TRB-HT-004%';

-- Insert the 6 new products that were not in the ERP yet.
insert into public.products (sku, name, line, unit, pack_size, type, sell_price, image_url, description) values
  ('TRB-HT-008-050G-P01', 'Dawa Afya',       'Herbal teas', 'pack', '50 g pouch', 'stock', 1500, '/products/dawa-afya-pouch.jpg',       'Immunity Booster Herbal Tonic Tea'),
  ('TRB-HT-009-050G-P01', 'Femme Comfort',    'Herbal teas', 'pack', '50 g jar',   'stock', 1500, '/products/femme-comfort-jar.jpg',     'Velvet Bloom Herbal Tonic Tea'),
  ('TRB-HT-010-050G-P01', 'Glow & Flow',      'Herbal teas', 'pack', '50 g jar',   'stock', 1500, '/products/glow-and-flow-jar.jpg',     'Hormonal Balance Herbal Tonic Tea'),
  ('TRB-HT-011-250G-P01', 'Hot Compress',     'Herbal teas', 'pack', '250 g pouch','stock', 2000, '/products/hot-compress-pouch.jpg',     'Herbal Soak & Steam Leaves'),
  ('TRB-HT-012-050G-P01', 'Rebuild',          'Herbal teas', 'pack', '50 g jar',   'stock', 1500, '/products/rebuild-jar.jpg',            'Metabolism Booster Herbal Tonic Tea'),
  ('TRB-HT-013-050G-P01', 'Soothe & Glow',    'Herbal teas', 'pack', '50 g jar',   'stock', 1500, '/products/soothe-and-glow-jar.jpg',   'Skin Wellness Herbal Tonic Tea')
on conflict (sku) do update set
  image_url = excluded.image_url,
  description = excluded.description;
