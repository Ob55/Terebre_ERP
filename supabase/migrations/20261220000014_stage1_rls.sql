-- Terebra ERP 0014: Stage 1 RLS policies and audit triggers for new tables.

-- ---------------------------------------------------------------- enable RLS
alter table public.quotations enable row level security;
alter table public.quote_lines enable row level security;
alter table public.delivery_notes enable row level security;
alter table public.dn_lines enable row level security;
alter table public.receipts enable row level security;
alter table public.receipt_lines enable row level security;

-- ---------------------------------------------------------------- quotations (staff tables pattern)
create policy staff_select on public.quotations for select to authenticated using (public.is_staff());
create policy staff_insert on public.quotations for insert to authenticated with check (public.can_write());
create policy staff_update on public.quotations for update to authenticated using (public.can_write()) with check (public.can_write());
create policy admin_delete on public.quotations for delete to authenticated using (public.is_admin());

create policy staff_select on public.quote_lines for select to authenticated using (public.is_staff());
create policy staff_insert on public.quote_lines for insert to authenticated with check (public.can_write());
create policy staff_update on public.quote_lines for update to authenticated using (public.can_write()) with check (public.can_write());
create policy admin_delete on public.quote_lines for delete to authenticated using (public.is_admin());

-- ---------------------------------------------------------------- delivery notes (staff tables pattern)
create policy staff_select on public.delivery_notes for select to authenticated using (public.is_staff());
create policy staff_insert on public.delivery_notes for insert to authenticated with check (public.can_write());
create policy staff_update on public.delivery_notes for update to authenticated using (public.can_write()) with check (public.can_write());
create policy admin_delete on public.delivery_notes for delete to authenticated using (public.is_admin());

create policy staff_select on public.dn_lines for select to authenticated using (public.is_staff());
create policy staff_insert on public.dn_lines for insert to authenticated with check (public.can_write());
create policy staff_update on public.dn_lines for update to authenticated using (public.can_write()) with check (public.can_write());
create policy admin_delete on public.dn_lines for delete to authenticated using (public.is_admin());

-- ---------------------------------------------------------------- receipts (staff tables pattern)
create policy staff_select on public.receipts for select to authenticated using (public.is_staff());
create policy staff_insert on public.receipts for insert to authenticated with check (public.can_write());
create policy staff_update on public.receipts for update to authenticated using (public.can_write()) with check (public.can_write());
create policy admin_delete on public.receipts for delete to authenticated using (public.is_admin());

create policy staff_select on public.receipt_lines for select to authenticated using (public.is_staff());
create policy staff_insert on public.receipt_lines for insert to authenticated with check (public.can_write());
create policy staff_update on public.receipt_lines for update to authenticated using (public.can_write()) with check (public.can_write());
create policy admin_delete on public.receipt_lines for delete to authenticated using (public.is_admin());

-- ---------------------------------------------------------------- grants for new tables
grant select, insert, update, delete on public.quotations to authenticated;
grant select, insert, update, delete on public.quote_lines to authenticated;
grant select, insert, update, delete on public.delivery_notes to authenticated;
grant select, insert, update, delete on public.dn_lines to authenticated;
grant select, insert, update, delete on public.receipts to authenticated;
grant select, insert, update, delete on public.receipt_lines to authenticated;

grant all on public.quotations to service_role;
grant all on public.quote_lines to service_role;
grant all on public.delivery_notes to service_role;
grant all on public.dn_lines to service_role;
grant all on public.receipts to service_role;
grant all on public.receipt_lines to service_role;

-- ---------------------------------------------------------------- audit triggers (same pattern as 0003)
create trigger audit_quotations after insert or update or delete on public.quotations
  for each row execute function public.audit_trigger();
create trigger audit_quote_lines after insert or update or delete on public.quote_lines
  for each row execute function public.audit_trigger();
create trigger audit_delivery_notes after insert or update or delete on public.delivery_notes
  for each row execute function public.audit_trigger();
create trigger audit_dn_lines after insert or update or delete on public.dn_lines
  for each row execute function public.audit_trigger();
create trigger audit_receipts after insert or update or delete on public.receipts
  for each row execute function public.audit_trigger();
create trigger audit_receipt_lines after insert or update or delete on public.receipt_lines
  for each row execute function public.audit_trigger();

-- ---------------------------------------------------------------- revoke internal helpers from authenticated
revoke execute on function public.create_delivery_note(jsonb) from authenticated;
grant execute on function public.create_delivery_note(jsonb) to authenticated;
revoke execute on function public.create_receipt(uuid) from authenticated;
grant execute on function public.create_receipt(uuid) to authenticated;
revoke execute on function public.expire_quotations() from authenticated;
grant execute on function public.expire_quotations() to authenticated;
grant execute on function public.global_search(text, int) to authenticated;
