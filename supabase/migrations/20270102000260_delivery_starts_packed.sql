-- A new delivery note was marked delivered at once (or 'partial'), so Packed, Dispatched and the rider's code
-- were never used and a customer would be told "Delivered" while the parcel was still here. It now starts as
-- packed. The order itself still closes as before, because the stock has left the store.
do $$
declare v_def text; v_new text;
begin
  select pg_get_functiondef(p.oid) into v_def from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.proname = 'create_delivery_note';
  v_new := replace(replace(v_def,
    'update public.delivery_notes set status = ''delivered'' where id = v_dn;', 'update public.delivery_notes set status = ''pending'' where id = v_dn;'),
    'update public.delivery_notes set status = ''partial'' where id = v_dn;', 'update public.delivery_notes set status = ''pending'' where id = v_dn;');
  if v_new = v_def then raise exception 'create_delivery_note is not as expected; nothing changed'; end if;
  execute v_new;
end $$;
alter table public.delivery_notes alter column status set default 'pending';
