'use server'

import { revalidatePath } from 'next/cache'
import { assertRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { friendly } from '@/lib/errors'
import type { ActionState } from '@/lib/types'

export async function generateForecast(_: ActionState, f: FormData): Promise<ActionState> {
  const me = await assertRole('admin', 'lead')
  if (typeof me === 'string') return { error: me }
  const month = Number(f.get('forecast_month'))
  const year = Number(f.get('forecast_year'))
  if (month < 1 || month > 12 || year < 2020) return { error: 'Enter a valid month and year.' }
  const supabase = await createClient()
  const { data: products } = await supabase.from('products').select('id, name').eq('active', true)
  if (!products?.length) return { error: 'No active products to forecast.' }

  const threeMonthsAgo = new Date(year, month - 4, 1).toISOString().slice(0, 10)
  const thisMonth = new Date(year, month - 1, 1).toISOString().slice(0, 10)

  const { data: sales } = await supabase.from('invoice_lines')
    .select('product_id, qty, invoices!inner(invoice_date, status)')
    .gte('invoices.invoice_date', threeMonthsAgo)
    .lt('invoices.invoice_date', thisMonth)
    .neq('invoices.status', 'void')

  const salesByProduct: Record<string, number> = {}
  for (const s of sales ?? []) {
    if (s.product_id) {
      salesByProduct[s.product_id] = (salesByProduct[s.product_id] ?? 0) + Number(s.qty)
    }
  }

  let inserted = 0
  for (const p of products) {
    const totalSold = salesByProduct[p.id] ?? 0
    const avgMonthly = totalSold / 3
    const suggested = Math.ceil(avgMonthly * 1.1)
    if (suggested > 0) {
      const { error } = await supabase.from('demand_forecasts').upsert({
        product_id: p.id, forecast_month: month, forecast_year: year,
        predicted_qty: avgMonthly, avg_monthly_sales: avgMonthly,
        suggested_po_qty: suggested, confidence: totalSold > 0 ? 70 : 10,
      }, { onConflict: 'product_id,forecast_month,forecast_year' })
      if (!error) inserted++
    }
  }

  revalidatePath('/forecasts')
  return { ok: `Forecast generated for ${inserted} products.` }
}
