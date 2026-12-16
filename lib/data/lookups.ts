import type { SupabaseClient } from '@supabase/supabase-js'

export async function customerOptions(db: SupabaseClient) {
  const { data } = await db.from('customers').select('id, customer_no, full_name, phone').eq('active', true).order('full_name')
  return (data ?? []).map((c) => ({ id: c.id, label: `${c.full_name} · ${c.customer_no}`, phone: c.phone as string }))
}
