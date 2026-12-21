-- Terebra ERP 0090: bring the repo in line with the live database.
-- Stages 1-7 (migrations 0012-0080) were applied to the live database by hand, with
-- some changes made there that never made it into these files. This migration adds those
-- changes so a fresh database built from the repo matches the live one:
--   * tables management_packs, month_close_logs, portal_carts, staff_transactions
--   * expense_categories."group" (used by Budgets and Reports)
--   * commission_lines.statement_id may be empty
--   * v_budget_vs_actual groups by expense category group
--   * access rules (policies) and table permissions that exist live
-- Already true on the live database: it is recorded there as applied, not run.

set local check_function_bodies = off;

drop policy "care_read_labs" on "public"."lab_results";

drop policy "care_write_labs" on "public"."lab_results";

drop view "public"."v_budget_vs_actual";

create table "public"."management_packs" (
  "id"           uuid                     not null default gen_random_uuid(),
  "period_id"    uuid,
  "title"        text                     not null,
  "generated_at" timestamp with time zone default now(),
  "generated_by" uuid,
  "data"         jsonb                    default '{}'::jsonb,
  "pdf_path"     text,
  constraint "management_packs_pkey" primary key (id)
);

alter table "public"."management_packs"
  enable row level security;

create table "public"."month_close_logs" (
  "id"           uuid                     not null default gen_random_uuid(),
  "period_id"    uuid,
  "step"         text                     not null,
  "status"       text                     not null default 'pending'::text,
  "details"      jsonb                    default '{}'::jsonb,
  "completed_at" timestamp with time zone,
  "completed_by" uuid,
  "created_at"   timestamp with time zone default now(),
  constraint "month_close_logs_pkey" primary key (id)
);

alter table "public"."month_close_logs"
  enable row level security;

create table "public"."portal_carts" (
  "id"          uuid                     not null default gen_random_uuid(),
  "customer_id" uuid                     not null,
  "items"       jsonb                    default '[]'::jsonb,
  "status"      text                     not null default 'active'::text,
  "created_at"  timestamp with time zone default now(),
  "updated_at"  timestamp with time zone default now(),
  constraint "portal_carts_pkey" primary key (id)
);

alter table "public"."portal_carts"
  enable row level security;

create table "public"."staff_transactions" (
  "id"         uuid                     not null default gen_random_uuid(),
  "account_id" uuid                     not null,
  "type"       text                     not null,
  "amount"     numeric(12,2)            not null,
  "reference"  text,
  "note"       text,
  "created_by" uuid,
  "created_at" timestamp with time zone default now(),
  constraint "staff_transactions_pkey" primary key (id),
  constraint "staff_transactions_type_check" check ((type = ANY (ARRAY['topup'::text, 'spend'::text, 'return'::text, 'adjustment'::text])))
);

alter table "public"."staff_transactions"
  enable row level security;

alter table "public"."expense_categories"
  add column "group" text default 'General'::text;

alter table "public"."commission_lines"
  alter column "statement_id" drop not null;

alter table "public"."management_packs"
  add constraint "management_packs_generated_by_fkey" foreign key (generated_by) references public.profiles(id);

alter table "public"."month_close_logs"
  add constraint "month_close_logs_completed_by_fkey" foreign key (completed_by) references public.profiles(id);

alter table "public"."portal_carts"
  add constraint "portal_carts_customer_id_fkey" foreign key (customer_id) references public.customers(id);

alter table "public"."staff_transactions"
  add constraint "staff_transactions_account_id_fkey" foreign key (account_id) references public.staff_accounts(id);

alter table "public"."staff_transactions"
  add constraint "staff_transactions_created_by_fkey" foreign key (created_by) references public.profiles(id);

create view "public"."v_budget_vs_actual" with (security_invoker=true) AS  SELECT b.id AS budget_id,
    b.month,
    ec.id AS category_id,
    ec.name AS category_name,
    ec."group" AS category_group,
    b.amount AS budgeted,
    COALESCE(sum(e.amount), (0)::numeric) AS actual,
    (b.amount - COALESCE(sum(e.amount), (0)::numeric)) AS variance,
        CASE
            WHEN (b.amount > (0)::numeric) THEN round(((COALESCE(sum(e.amount), (0)::numeric) / b.amount) * (100)::numeric), 1)
            ELSE (0)::numeric
        END AS pct_used
   FROM ((public.budgets b
     JOIN public.expense_categories ec ON ((ec.id = b.category_id)))
     LEFT JOIN public.expenses e ON (((e.category_id = ec.id) AND (date_trunc('month'::text, (e.expense_date)::timestamp with time zone) = date_trunc('month'::text, (b.month)::timestamp with time zone)) AND (e.status <> 'rejected'::text))))
  GROUP BY b.id, b.month, ec.id, ec.name, ec."group";

create policy "care_rw_ap" on "public"."action_plans"
  for all
  to "authenticated"
  using ((exists ( select 1
   from public.profiles
  where ((profiles.id = auth.uid()) AND (profiles.role = ANY (ARRAY['admin'::public.user_role, 'lead'::public.user_role, 'care'::public.user_role])) AND profiles.active))))
  with check ((EXISTS ( SELECT 1
   FROM public.profiles
  WHERE ((profiles.id = auth.uid()) AND (profiles.role = ANY (ARRAY['admin'::public.user_role, 'lead'::public.user_role, 'care'::public.user_role])) AND profiles.active))));

create policy "care_read_cn" on "public"."care_notes"
  for select
  to "authenticated"
  using ((exists ( select 1
   from public.profiles
  where ((profiles.id = auth.uid()) AND (profiles.role = ANY (ARRAY['admin'::public.user_role, 'lead'::public.user_role, 'care'::public.user_role])) AND profiles.active))));

create policy "care_write_cn" on "public"."care_notes"
  for insert
  to "authenticated"
  with check ((EXISTS ( SELECT 1
   FROM public.profiles
  WHERE ((profiles.id = auth.uid()) AND (profiles.role = ANY (ARRAY['admin'::public.user_role, 'lead'::public.user_role, 'care'::public.user_role])) AND profiles.active))));

create policy "admin_write_commissions2" on "public"."commission_lines"
  for all
  to "authenticated"
  using (public.is_admin())
  with check (public.is_admin());

create policy "staff_read_cl" on "public"."commission_lines"
  for select
  to "authenticated"
  using ((exists ( select 1
   from public.profiles
  where
    ((profiles.id = auth.uid()) AND (profiles.role = ANY (ARRAY['admin'::public.user_role, 'lead'::public.user_role, 'finance'::public.user_role, 'viewer'::public.user_role])) AND
    profiles.active))));

create policy "staff_read_de" on "public"."delivery_events"
  for select
  to "authenticated"
  using ((exists ( select 1
   from public.profiles
  where ((profiles.id = auth.uid()) AND (profiles.role = ANY (ARRAY['admin'::public.user_role, 'lead'::public.user_role, 'viewer'::public.user_role])) AND profiles.active))));

create policy "staff_write_de" on "public"."delivery_events"
  for insert
  to "authenticated"
  with check ((EXISTS ( SELECT 1
   FROM public.profiles
  WHERE ((profiles.id = auth.uid()) AND (profiles.role = ANY (ARRAY['admin'::public.user_role, 'lead'::public.user_role])) AND profiles.active))));

create policy "staff_insert" on "public"."delivery_zones"
  for insert
  to "authenticated"
  with check ((EXISTS ( SELECT 1
   FROM public.profiles
  WHERE ((profiles.id = auth.uid()) AND (profiles.role = ANY (ARRAY['admin'::public.user_role, 'lead'::public.user_role])) AND profiles.active))));

create policy "staff_update" on "public"."delivery_zones"
  for update
  to "authenticated"
  using ((exists ( select 1
   from public.profiles
  where ((profiles.id = auth.uid()) AND (profiles.role = ANY (ARRAY['admin'::public.user_role, 'lead'::public.user_role])) AND profiles.active))));

create policy "care_read_labs_new" on "public"."lab_results"
  for select
  to "authenticated"
  using ((exists ( select 1
   from public.profiles
  where ((profiles.id = auth.uid()) AND (profiles.role = ANY (ARRAY['admin'::public.user_role, 'lead'::public.user_role, 'care'::public.user_role])) AND profiles.active))));

create policy "care_read_labs" on "public"."lab_results"
  for select
  to "authenticated"
  using ((exists ( select 1
   from public.profiles
  where ((profiles.id = auth.uid()) AND ((profiles.role)::text = ANY (ARRAY['admin'::text, 'lead'::text, 'care'::text])) AND profiles.active))));

create policy "care_write_labs" on "public"."lab_results"
  for insert
  to "authenticated"
  with check ((EXISTS ( SELECT 1
   FROM public.profiles
  WHERE ((profiles.id = auth.uid()) AND ((profiles.role)::text = ANY (ARRAY['admin'::text, 'lead'::text, 'care'::text])) AND profiles.active))));

create policy "admin_read_packs" on "public"."management_packs"
  for select
  to "authenticated"
  using ((exists ( select 1
   from public.profiles
  where ((profiles.id = auth.uid()) AND (profiles.role = ANY (ARRAY['admin'::public.user_role, 'finance'::public.user_role])) AND profiles.active))));

create policy "admin_write_packs" on "public"."management_packs"
  for all
  to "authenticated"
  using (public.is_admin())
  with check (public.is_admin());

create policy "admin_delete" on "public"."message_log"
  for delete
  to "authenticated"
  using ((exists ( select 1
   from public.profiles
  where ((profiles.id = auth.uid()) AND (profiles.role = 'admin'::public.user_role) AND profiles.active))));

create policy "staff_update" on "public"."message_log"
  for update
  to "authenticated"
  using ((exists ( select 1
   from public.profiles
  where ((profiles.id = auth.uid()) AND (profiles.role = ANY (ARRAY['admin'::public.user_role, 'lead'::public.user_role])) AND profiles.active))));

create policy "admin_delete" on "public"."message_templates"
  for delete
  to "authenticated"
  using ((exists ( select 1
   from public.profiles
  where ((profiles.id = auth.uid()) AND (profiles.role = 'admin'::public.user_role) AND profiles.active))));

create policy "staff_insert" on "public"."message_templates"
  for insert
  to "authenticated"
  with check ((EXISTS ( SELECT 1
   FROM public.profiles
  WHERE ((profiles.id = auth.uid()) AND (profiles.role = ANY (ARRAY['admin'::public.user_role, 'lead'::public.user_role])) AND profiles.active))));

create policy "staff_update" on "public"."message_templates"
  for update
  to "authenticated"
  using ((exists ( select 1
   from public.profiles
  where ((profiles.id = auth.uid()) AND (profiles.role = ANY (ARRAY['admin'::public.user_role, 'lead'::public.user_role])) AND profiles.active))));

create policy "admin_read_month_close" on "public"."month_close_logs"
  for select
  to "authenticated"
  using ((exists ( select 1
   from public.profiles
  where ((profiles.id = auth.uid()) AND (profiles.role = ANY (ARRAY['admin'::public.user_role, 'finance'::public.user_role])) AND profiles.active))));

create policy "admin_write_month_close" on "public"."month_close_logs"
  for all
  to "authenticated"
  using (public.is_admin())
  with check (public.is_admin());

create policy "staff_read_carts" on "public"."portal_carts"
  for select
  to "authenticated"
  using ((exists ( select 1
   from public.profiles
  where ((profiles.id = auth.uid()) AND (profiles.role = ANY (ARRAY['admin'::public.user_role, 'lead'::public.user_role, 'viewer'::public.user_role])) AND profiles.active))));

create policy "staff_write_carts" on "public"."portal_carts"
  for all
  to "authenticated"
  using ((exists ( select 1
   from public.profiles
  where ((profiles.id = auth.uid()) AND (profiles.role = ANY (ARRAY['admin'::public.user_role, 'lead'::public.user_role])) AND profiles.active))))
  with check ((EXISTS ( SELECT 1
   FROM public.profiles
  WHERE ((profiles.id = auth.uid()) AND (profiles.role = ANY (ARRAY['admin'::public.user_role, 'lead'::public.user_role])) AND profiles.active))));

create policy "admin_delete" on "public"."ratings"
  for delete
  to "authenticated"
  using ((exists ( select 1
   from public.profiles
  where ((profiles.id = auth.uid()) AND (profiles.role = 'admin'::public.user_role) AND profiles.active))));

create policy "staff_read_rc" on "public"."receipt_checks"
  for select
  to "authenticated"
  using ((exists ( select 1
   from public.profiles
  where ((profiles.id = auth.uid()) AND (profiles.role = ANY (ARRAY['admin'::public.user_role, 'lead'::public.user_role, 'viewer'::public.user_role])) AND profiles.active))));

create policy "admin_write_staff_accounts" on "public"."staff_accounts"
  for all
  to "authenticated"
  using (public.is_admin())
  with check (public.is_admin());

create policy "staff_read_staff_accounts" on "public"."staff_accounts"
  for select
  to "authenticated"
  using ((exists ( select 1
   from public.profiles
  where ((profiles.id = auth.uid()) AND (profiles.role = ANY (ARRAY['admin'::public.user_role, 'lead'::public.user_role, 'finance'::public.user_role])) AND profiles.active))));

create policy "admin_write_staff_tx" on "public"."staff_transactions"
  for all
  to "authenticated"
  using (public.is_admin())
  with check (public.is_admin());

create policy "staff_read_staff_tx" on "public"."staff_transactions"
  for select
  to "authenticated"
  using ((exists ( select 1
   from public.profiles
  where ((profiles.id = auth.uid()) AND (profiles.role = ANY (ARRAY['admin'::public.user_role, 'lead'::public.user_role, 'finance'::public.user_role])) AND profiles.active))));

create policy "care_write_ws" on "public"."wellness_scores"
  for insert
  to "authenticated"
  with check ((EXISTS ( SELECT 1
   FROM public.profiles
  WHERE ((profiles.id = auth.uid()) AND (profiles.role = ANY (ARRAY['admin'::public.user_role, 'lead'::public.user_role, 'care'::public.user_role])) AND profiles.active))));

create policy "staff_read_ws" on "public"."wellness_scores"
  for select
  to "authenticated"
  using ((exists ( select 1
   from public.profiles
  where
    ((profiles.id = auth.uid()) AND (profiles.role = ANY (ARRAY['admin'::public.user_role, 'lead'::public.user_role, 'care'::public.user_role, 'viewer'::public.user_role])) AND
    profiles.active))));

grant delete, insert, maintain, references, select, trigger, truncate, update on table "public"."action_plans" to "authenticated";

grant delete, insert, maintain, references, select, trigger, truncate, update on table "public"."action_plans" to "service_role";

grant delete, insert, maintain, references, select, trigger, truncate, update on table "public"."automations" to "authenticated";

grant delete, insert, maintain, references, select, trigger, truncate, update on table "public"."automations" to "service_role";

grant delete, insert, maintain, references, select, trigger, truncate, update on table "public"."batch_recalls" to "authenticated";

grant delete, insert, maintain, references, select, trigger, truncate, update on table "public"."batch_recalls" to "service_role";

grant delete, insert, maintain, references, select, trigger, truncate, update on table "public"."budgets" to "service_role";

grant delete, insert, maintain, references, select, trigger, truncate, update on table "public"."campaigns" to "authenticated";

grant delete, insert, maintain, references, select, trigger, truncate, update on table "public"."campaigns" to "service_role";

grant delete, insert, maintain, references, select, trigger, truncate, update on table "public"."commission_lines" to "authenticated";

grant delete, insert, maintain, references, select, trigger, truncate, update on table "public"."commission_lines" to "service_role";

grant delete, insert, maintain, references, select, trigger, truncate, update on table "public"."consents" to "authenticated";

grant delete, insert, maintain, references, select, trigger, truncate, update on table "public"."consents" to "service_role";

grant delete, insert, maintain, references, select, trigger, truncate, update on table "public"."contacts" to "authenticated";

grant delete, insert, maintain, references, select, trigger, truncate, update on table "public"."contacts" to "service_role";

grant delete, insert, maintain, references, select, trigger, truncate, update on table "public"."corporate_voucher_orders" to "authenticated";

grant delete, insert, maintain, references, select, trigger, truncate, update on table "public"."corporate_voucher_orders" to "service_role";

grant delete, insert, maintain, references, select, trigger, truncate, update on table "public"."cost_centres" to "service_role";

grant delete, insert, maintain, references, select, trigger, truncate, update on table "public"."crm_activities" to "service_role";

grant delete, insert, maintain, references, select, trigger, truncate, update on table "public"."customer_segments" to "service_role";

grant delete, insert, maintain, references, select, trigger, truncate, update on table "public"."customer_tag_map" to "service_role";

grant delete, insert, maintain, references, select, trigger, truncate, update on table "public"."customer_tags" to "service_role";

grant delete, insert, maintain, references, select, trigger, truncate, update on table "public"."delivery_events" to "authenticated";

grant delete, insert, maintain, references, select, trigger, truncate, update on table "public"."delivery_events" to "service_role";

grant delete, insert, maintain, references, select, trigger, truncate, update on table "public"."food_diary" to "authenticated";

grant delete, insert, maintain, references, select, trigger, truncate, update on table "public"."food_diary" to "service_role";

grant delete, insert, maintain, references, select, trigger, truncate, update on table "public"."gift_vouchers" to "authenticated";

grant delete, insert, maintain, references, select, trigger, truncate, update on table "public"."gift_vouchers" to "service_role";

grant delete, insert, maintain, references, select, trigger, truncate, update on table "public"."management_packs" to "authenticated", "postgres", "service_role";

grant delete, insert, maintain, references, select, trigger, truncate, update on table "public"."memberships" to "authenticated";

grant delete, insert, maintain, references, select, trigger, truncate, update on table "public"."memberships" to "service_role";

grant delete, insert, maintain, references, select, trigger, truncate, update on table "public"."message_log" to "authenticated";

grant delete, insert, maintain, references, select, trigger, truncate, update on table "public"."month_close_logs" to "authenticated", "postgres", "service_role";

grant delete, insert, maintain, references, select, trigger, truncate, update on table "public"."outcomes_exports" to "authenticated";

grant delete, insert, maintain, references, select, trigger, truncate, update on table "public"."outcomes_exports" to "service_role";

grant delete, insert, maintain, references, select, trigger, truncate, update on table "public"."partner_labs" to "authenticated";

grant delete, insert, maintain, references, select, trigger, truncate, update on table "public"."partner_labs" to "service_role";

grant delete, insert, maintain, references, select, trigger, truncate, update on table "public"."portal_carts" to "authenticated", "postgres", "service_role";

grant delete, insert, maintain, references, select, trigger, truncate, update on table "public"."price_history" to "authenticated";

grant delete, insert, maintain, references, select, trigger, truncate, update on table "public"."price_history" to "service_role";

grant delete, insert, maintain, references, select, trigger, truncate, update on table "public"."receipt_checks" to "authenticated";

grant delete, insert, maintain, references, select, trigger, truncate, update on table "public"."receipt_checks" to "service_role";

grant delete, insert, maintain, references, select, trigger, truncate, update on table "public"."sales_targets" to "service_role";

grant delete, insert, maintain, references, select, trigger, truncate, update on table "public"."staff_transactions" to "authenticated", "postgres", "service_role";

grant delete, insert, maintain, references, select, trigger, truncate, update on table "public"."subscription_credits" to "authenticated";

grant delete, insert, maintain, references, select, trigger, truncate, update on table "public"."subscription_credits" to "service_role";

grant delete, insert, maintain, references, select, trigger, truncate, update on table "public"."subscription_logs" to "authenticated";

grant delete, insert, maintain, references, select, trigger, truncate, update on table "public"."subscription_logs" to "service_role";

grant delete, insert, maintain, references, select, trigger, truncate, update on table "public"."suppression_list" to "authenticated";

grant delete, insert, maintain, references, select, trigger, truncate, update on table "public"."suppression_list" to "service_role";

grant delete, insert, maintain, references, select, trigger, truncate, update on table "public"."wellness_scores" to "authenticated";

grant delete, insert, maintain, references, select, trigger, truncate, update on table "public"."wellness_scores" to "service_role";

grant delete, insert, maintain, references, select, trigger, truncate, update on table "public"."whatsapp_messages" to "authenticated";

grant delete, insert, maintain, references, select, trigger, truncate, update on table "public"."whatsapp_messages" to "service_role";

grant delete, insert, maintain, references, select, trigger, truncate, update on table "public"."v_agent_dashboard" to "authenticated";

grant delete, insert, maintain, references, select, trigger, truncate, update on table "public"."v_agent_dashboard" to "service_role";

grant delete, insert, maintain, references, select, trigger, truncate, update on table "public"."v_budget_vs_actual" to "authenticated", "postgres", "service_role";

grant delete, insert, maintain, references, select, trigger, truncate, update on table "public"."v_commission_summary" to "authenticated";

grant delete, insert, maintain, references, select, trigger, truncate, update on table "public"."v_commission_summary" to "service_role";

grant delete, insert, maintain, references, select, trigger, truncate, update on table "public"."v_customer_ledger" to "authenticated";

grant delete, insert, maintain, references, select, trigger, truncate, update on table "public"."v_customer_ledger" to "service_role";

grant delete, insert, maintain, references, select, trigger, truncate, update on table "public"."v_customer_lifetime" to "authenticated";

grant delete, insert, maintain, references, select, trigger, truncate, update on table "public"."v_customer_lifetime" to "service_role";

grant delete, insert, maintain, references, select, trigger, truncate, update on table "public"."v_rider_dashboard" to "authenticated";

grant delete, insert, maintain, references, select, trigger, truncate, update on table "public"."v_rider_dashboard" to "service_role";

grant delete, insert, maintain, references, select, trigger, truncate, update on table "public"."v_stock_valuation" to "authenticated";

grant delete, insert, maintain, references, select, trigger, truncate, update on table "public"."v_stock_valuation" to "service_role";

grant delete, insert, maintain, references, select, trigger, truncate, update on table "public"."v_subscription_health" to "authenticated";

grant delete, insert, maintain, references, select, trigger, truncate, update on table "public"."v_subscription_health" to "service_role";

grant delete, insert, maintain, references, select, trigger, truncate, update on table "public"."v_supplier_balance" to "authenticated";

grant delete, insert, maintain, references, select, trigger, truncate, update on table "public"."v_supplier_balance" to "service_role";

grant delete, insert, maintain, references, select, trigger, truncate, update on table "public"."v_supplier_scorecard" to "authenticated";

grant delete, insert, maintain, references, select, trigger, truncate, update on table "public"."v_supplier_scorecard" to "service_role";

grant delete, insert, maintain, references, select, trigger, truncate, update on table "public"."v_voucher_summary" to "authenticated";

grant delete, insert, maintain, references, select, trigger, truncate, update on table "public"."v_voucher_summary" to "service_role";
