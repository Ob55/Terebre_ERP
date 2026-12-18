import type { SupabaseClient } from '@supabase/supabase-js'

// "active rows, plus these ids" so an edit form still shows a record that was deactivated since.
const uuid = /^[0-9a-f-]{36}$/i
export const activeOr = (ids: (string | null | undefined)[]) => {
  const keep = ids.filter((x): x is string => !!x && uuid.test(x))
  return keep.length ? `active.eq.true,id.in.(${keep.join(',')})` : 'active.eq.true'
}

export async function customerOptions(db: SupabaseClient, include?: string | null) {
  const { data } = await db.from('customers').select('id, customer_no, full_name, phone, active').or(activeOr([include])).order('full_name')
  return (data ?? []).map((c) => ({
    id: c.id, label: `${c.full_name} · ${c.customer_no}${c.active ? '' : ' (inactive)'}`, phone: c.phone as string,
  }))
}
