-- Terebra ERP 0012: Stage 1 enum additions.
-- ALTER TYPE ... ADD VALUE cannot run inside a transaction block,
-- so this migration must be separate from the table-creation migration.

alter type public.so_status add value if not exists 'part_delivered' before 'delivered';
