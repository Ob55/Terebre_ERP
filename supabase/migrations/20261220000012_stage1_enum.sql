-- Terebra ERP 0012: Stage 1 enum additions.
-- ALTER TYPE ... ADD VALUE cannot run inside a transaction block,
-- so this migration must be separate from the table-creation migration.

alter type public.so_status add value if not exists 'part_delivered' before 'delivered';

-- Staff and portal roles used by the stage 2-7 access rules (the live database already has these).
alter type public.user_role add value if not exists 'agent';
alter type public.user_role add value if not exists 'finance';
alter type public.user_role add value if not exists 'rider';
alter type public.user_role add value if not exists 'care';
alter type public.user_role add value if not exists 'customer';
