-- 1. The live M-Pesa keys live in Supabase Vault (encrypted). Only the server (service_role) can read them, through this
--    function: no login, not even an Admin, can see or change them. Developers set them with scripts/mpesa-live.mjs.
create or replace function public.mpesa_credentials() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_object_agg(name, decrypted_secret), '{}'::jsonb)
    from vault.decrypted_secrets
   where name in ('mpesa_consumer_key', 'mpesa_consumer_secret', 'mpesa_passkey')
$$;
revoke all on function public.mpesa_credentials() from public, anon, authenticated;
grant execute on function public.mpesa_credentials() to service_role;

-- 2. paybill_auto_at says the Paybill is connected. Only a developer's script sets it now, never a login.
create or replace function public.settings_paybill_guard() returns trigger
language plpgsql set search_path = '' as $$
begin
  if current_user = 'authenticated' and new.paybill_auto_at is distinct from old.paybill_auto_at then
    raise exception 'The Paybill connection can only be changed by a developer.' using errcode = '42501';
  end if;
  return new;
end $$;
drop trigger if exists settings_paybill_guard on public.settings;
create trigger settings_paybill_guard before update on public.settings
  for each row execute function public.settings_paybill_guard();

-- 3. The payer's name comes only with the Paybill confirmation. For a prompt the payment is usually stored first,
--    from the prompt's own result, so the confirmation adds the name to it. A name already there is kept.
create or replace function public.set_mpesa_payer_name(p_code text, p_name text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_trusted() then raise exception 'Permission denied' using errcode = '42501'; end if;
  update public.payments set payer_name = nullif(btrim(p_name), '')
   where mpesa_trans_id = upper(p_code) and nullif(btrim(payer_name), '') is null and nullif(btrim(p_name), '') is not null;
end $$;
revoke all on function public.set_mpesa_payer_name(text, text) from public, anon, authenticated;
grant execute on function public.set_mpesa_payer_name(text, text) to service_role;
