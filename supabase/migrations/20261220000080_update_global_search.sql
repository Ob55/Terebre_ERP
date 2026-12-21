-- Return columns changed since stage 1, so drop first (create or replace cannot change a return type).
drop function if exists public.global_search(text, int);

-- Update global_search to cover all entity types from stages 2-7
create or replace function public.global_search(p_query text, p_limit int default 20)
returns table(kind text, id uuid, label text, detail text)
language sql stable security definer
as $$
  (select 'customer', c.id, c.full_name, coalesce(c.phone,'')
   from public.customers c where c.full_name ilike '%' || p_query || '%' or c.phone ilike '%' || p_query || '%' or c.email ilike '%' || p_query || '%'
   limit p_limit)
  union all
  (select 'quotation', q.id, q.quote_no, coalesce(c.full_name,'')
   from public.quotations q join public.customers c on c.id = q.customer_id
   where q.quote_no ilike '%' || p_query || '%' or c.full_name ilike '%' || p_query || '%'
   limit p_limit)
  union all
  (select 'sales_order', s.id, s.so_no, coalesce(c.full_name,'')
   from public.sales_orders s join public.customers c on c.id = s.customer_id
   where s.so_no ilike '%' || p_query || '%' or c.full_name ilike '%' || p_query || '%'
   limit p_limit)
  union all
  (select 'invoice', i.id, i.invoice_no, coalesce(c.full_name,'')
   from public.invoices i join public.customers c on c.id = i.customer_id
   where i.invoice_no ilike '%' || p_query || '%' or c.full_name ilike '%' || p_query || '%'
   limit p_limit)
  union all
  (select 'delivery_note', d.id, d.dn_no, coalesce(c.full_name,'')
   from public.delivery_notes d join public.customers c on c.id = d.customer_id
   where d.dn_no ilike '%' || p_query || '%' or c.full_name ilike '%' || p_query || '%'
   limit p_limit)
  union all
  (select 'receipt', r.id, r.receipt_no, coalesce(c.full_name,'')
   from public.receipts r join public.customers c on c.id = r.customer_id
   where r.receipt_no ilike '%' || p_query || '%' or c.full_name ilike '%' || p_query || '%'
   limit p_limit)
  union all
  (select 'payment', p.id, coalesce(p.mpesa_trans_id, p.reference, 'Payment'), coalesce(p.payer_name,'')
   from public.payments p
   where p.mpesa_trans_id ilike '%' || p_query || '%' or p.reference ilike '%' || p_query || '%' or p.payer_name ilike '%' || p_query || '%'
   limit p_limit)
  union all
  (select 'purchase_order', po.id, po.po_no, coalesce(sup.name,'')
   from public.purchase_orders po join public.suppliers sup on sup.id = po.supplier_id
   where po.po_no ilike '%' || p_query || '%' or sup.name ilike '%' || p_query || '%'
   limit p_limit)
  union all
  (select 'supplier_invoice', si.id, si.inv_no, coalesce(sup.name,'')
   from public.supplier_invoices si join public.suppliers sup on sup.id = si.supplier_id
   where si.inv_no ilike '%' || p_query || '%' or sup.name ilike '%' || p_query || '%'
   limit p_limit)
  union all
  (select 'credit_note', cn.id, cn.cn_no, coalesce(c.full_name,'')
   from public.credit_notes cn join public.customers c on c.id = cn.customer_id
   where cn.cn_no ilike '%' || p_query || '%' or c.full_name ilike '%' || p_query || '%'
   limit p_limit)
  union all
  (select 'product', pr.id, pr.name, coalesce(pr.sku,'')
   from public.products pr
   where pr.name ilike '%' || p_query || '%' or pr.sku ilike '%' || p_query || '%'
   limit p_limit)
  union all
  (select 'supplier', sup.id, sup.name, coalesce(sup.phone,'')
   from public.suppliers sup
   where sup.name ilike '%' || p_query || '%' or sup.phone ilike '%' || p_query || '%'
   limit p_limit)
  union all
  (select 'formulation_request', fr.id, fr.request_no, coalesce(c.full_name,'')
   from public.formulation_requests fr join public.customers c on c.id = fr.customer_id
   where fr.request_no ilike '%' || p_query || '%' or c.full_name ilike '%' || p_query || '%'
   limit p_limit)
  union all
  (select 'appointment', a.id, a.appointment_no, coalesce(c.full_name,'')
   from public.appointments a join public.customers c on c.id = a.customer_id
   where a.appointment_no ilike '%' || p_query || '%' or c.full_name ilike '%' || p_query || '%'
   limit p_limit)
  union all
  (select 'complaint', cmp.id, cmp.complaint_no, coalesce(c.full_name,'')
   from public.complaints cmp join public.customers c on c.id = cmp.customer_id
   where cmp.complaint_no ilike '%' || p_query || '%' or c.full_name ilike '%' || p_query || '%'
   limit p_limit)
  union all
  (select 'agent', ag.id, ag.full_name, coalesce(ag.agent_code,'')
   from public.agents ag
   where ag.full_name ilike '%' || p_query || '%' or ag.agent_code ilike '%' || p_query || '%'
   limit p_limit)
  union all
  (select 'expense', e.id, e.expense_no, coalesce(pr.full_name,'')
   from public.expenses e join public.profiles pr on pr.id = e.staff_id
   where e.expense_no ilike '%' || p_query || '%' or pr.full_name ilike '%' || p_query || '%'
   limit p_limit)
  union all
  (select 'batch', b.id, b.batch_no, coalesce(pr.name,'')
   from public.batches b join public.products pr on pr.id = b.product_id
   where b.batch_no ilike '%' || p_query || '%' or pr.name ilike '%' || p_query || '%'
   limit p_limit)
  union all
  (select 'formula', f.id, f.name, coalesce(f.code,'')
   from public.formulas f
   where f.name ilike '%' || p_query || '%' or f.code ilike '%' || p_query || '%'
   limit p_limit)
  union all
  (select 'course', co.id, co.title, ''
   from public.courses co
   where co.title ilike '%' || p_query || '%'
   limit p_limit)
  limit p_limit
$$;

grant execute on function public.global_search(text, int) to authenticated;
grant execute on function public.global_search(text, int) to service_role;
