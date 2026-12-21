-- Performance indexes for columns queried in app code but not yet indexed
-- Identified by cross-referencing .eq/.order/.gte/.lte calls against existing indexes

-- payments: customer_id queried on customer detail, dashboard, process actions
create index if not exists idx_payments_customer on public.payments(customer_id);

-- sales_orders: customer_id, status queried on customer detail, agent dashboard, dashboard
create index if not exists idx_sales_orders_customer on public.sales_orders(customer_id);
create index if not exists idx_sales_orders_status on public.sales_orders(status);

-- supplier_invoices: supplier_id, po_id, status queried on supplier detail, PO detail, dashboard
create index if not exists idx_supplier_invoices_supplier on public.supplier_invoices(supplier_id);
create index if not exists idx_supplier_invoices_po on public.supplier_invoices(po_id);
create index if not exists idx_supplier_invoices_status on public.supplier_invoices(status);

-- supplier_payments: supplier_id, supplier_invoice_id queried on supplier detail, SI detail
create index if not exists idx_supplier_payments_supplier on public.supplier_payments(supplier_id);
create index if not exists idx_supplier_payments_si on public.supplier_payments(supplier_invoice_id);

-- purchase_orders: supplier_id, status queried on supplier detail, dashboard
create index if not exists idx_purchase_orders_supplier on public.purchase_orders(supplier_id);
create index if not exists idx_purchase_orders_status on public.purchase_orders(status);

-- goods_received: po_id queried on PO detail
create index if not exists idx_goods_received_po on public.goods_received(po_id);

-- invoice_lines: invoice_id queried on invoice detail pages
create index if not exists idx_invoice_lines_invoice on public.invoice_lines(invoice_id);

-- supplier_invoice_lines: supplier_invoice_id queried on SI detail
create index if not exists idx_si_lines_si on public.supplier_invoice_lines(supplier_invoice_id);

-- custom_mixes: customer_id queried on customer detail
create index if not exists idx_custom_mixes_customer on public.custom_mixes(customer_id);

-- memberships: customer_id queried on membership pages
create index if not exists idx_memberships_customer on public.memberships(customer_id);

-- gift_vouchers: code queried for redemption, status for filtering
create index if not exists idx_gift_vouchers_code on public.gift_vouchers(code);
create index if not exists idx_gift_vouchers_status on public.gift_vouchers(status);

-- wellness_scores: customer_id queried on health pages
create index if not exists idx_wellness_scores_customer on public.wellness_scores(customer_id);

-- invoices: so_id queried on SO detail pages
create index if not exists idx_invoices_so on public.invoices(so_id);

-- invoices: status partial index for overdue (dashboard hot path)
create index if not exists idx_invoices_overdue on public.invoices(due_date) where status = 'overdue';

-- profiles: supplier_id queried on supplier detail
create index if not exists idx_profiles_supplier on public.profiles(supplier_id) where supplier_id is not null;

-- riders: user_id for rider dashboard lookup
create index if not exists idx_riders_user on public.riders(user_id);

-- subscriptions: status partial for active subs (cron + dashboard)
create index if not exists idx_subscriptions_active on public.subscriptions(customer_id) where status = 'active';

-- payments: mpesa_trans_id for duplicate check in process-actions
create index if not exists idx_payments_mpesa on public.payments(mpesa_trans_id) where mpesa_trans_id is not null;

-- payments: match_status for unmatched payment filtering (dashboard, cron)
create index if not exists idx_payments_match_status on public.payments(match_status) where match_status = 'unmatched';

-- health tables: customer_id used heavily on health profile pages
create index if not exists idx_health_measurements_customer on public.health_measurements(customer_id);
create index if not exists idx_health_checkins_customer on public.health_checkins(customer_id);
create index if not exists idx_lab_results_customer on public.lab_results(customer_id);
create index if not exists idx_care_notes_customer on public.care_notes(customer_id);
create index if not exists idx_adverse_events_customer on public.adverse_events(customer_id);
create index if not exists idx_action_plans_customer on public.action_plans(customer_id);
create index if not exists idx_health_profiles_customer on public.health_profiles(customer_id);

-- coach_messages: customer_id for coaching detail page
create index if not exists idx_coach_messages_customer on public.coach_messages(customer_id);

-- lesson_progress: customer_id for coaching detail page
create index if not exists idx_lesson_progress_customer on public.lesson_progress(customer_id);

-- crm_activities: customer_id for customer detail CRM tab
create index if not exists idx_crm_activities_customer on public.crm_activities(customer_id);

-- stk_requests: customer_id for STK prompts on customer detail
create index if not exists idx_stk_requests_customer on public.stk_requests(customer_id);

-- so_lines: custom_mix_id for mix order lookup
create index if not exists idx_so_lines_mix on public.so_lines(custom_mix_id) where custom_mix_id is not null;

-- complaints: status partial index for open complaints (dashboard)
create index if not exists idx_complaints_open on public.complaints(created_at) where status = 'open';

-- invoices: invoice_date for dashboard sparklines
create index if not exists idx_invoices_date on public.invoices(invoice_date);

-- invoices: customer_id for customer detail page
create index if not exists idx_invoices_customer on public.invoices(customer_id);

-- course_enrollments: course_id for course detail page
create index if not exists idx_course_enrollments_course on public.course_enrollments(course_id);

-- challenge_participation: challenge_id for challenge detail page
create index if not exists idx_challenge_participation_challenge on public.challenge_participation(challenge_id);
