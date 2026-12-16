import type { SupabaseClient } from '@supabase/supabase-js'
import { notify } from '@/lib/notify'

// Email the supplier's address on file plus their portal users (deduplicated).
export async function emailSupplier(db: SupabaseClient, supplierId: string, msg: { subject: string; body: string; template: string; related?: { table: string; id: string } }) {
  const [{ data: s }, { data: users }] = await Promise.all([
    db.from('suppliers').select('email').eq('id', supplierId).single(),
    db.from('profiles').select('email').eq('supplier_id', supplierId).eq('active', true),
  ])
  const to = [...new Set([s?.email, ...(users ?? []).map((u) => u.email)].filter((e): e is string => !!e))]
  return Promise.all(to.map((addr) => notify({ channel: 'email', to: addr, ...msg })))
}

export const portalUrl = (path: string) => `${(process.env.NEXT_PUBLIC_SITE_URL ?? '').replace(/\/$/, '')}${path}`
