import type { SupabaseClient } from '@supabase/supabase-js'
import { friendly } from '@/lib/errors'
import { readManual } from '@/lib/manual'
import { emailSupplier } from '@/lib/notify/supplier'

const MAX = 4 * 1024 * 1024   // Vercel caps request bodies at 4.5 MB
const TYPES: Record<string, string> = { 'application/pdf': 'pdf', 'image/jpeg': 'jpg', 'image/png': 'png' }

// Shared by the supplier portal and Admin "enter on behalf": upload the document, then create the
// invoice and its lines in one database transaction.
export async function submitSupplierInvoice(db: SupabaseClient, f: FormData, opts: { asAdmin: boolean }) {
  const po_id = String(f.get('po_id') ?? '')
  const { data: po } = await db.from('purchase_orders').select('id, supplier_id').eq('id', po_id).maybeSingle()
  if (!po) return { error: 'Purchase order not found.' }

  const lines = [...f.entries()].filter(([k]) => k.startsWith('qty:'))
    .map(([k, v]) => ({ po_line_id: k.slice(4), qty: Number(v || 0), unit_cost: opts.asAdmin ? f.get(`cost:${k.slice(4)}`) : null }))
    .filter((l) => l.qty > 0)
  if (!lines.length) return { error: 'Enter a quantity for at least one line.' }

  let pdf_url: string | null = null
  const file = f.get('document')
  if (file instanceof File && file.size > 0) {
    if (file.size > MAX) return { error: 'The document must be 4 MB or smaller.' }
    const ext = TYPES[file.type]
    if (!ext) return { error: 'Upload a PDF, JPG or PNG.' }
    const path = `${po.supplier_id}/${crypto.randomUUID()}.${ext}`
    const { error } = await db.storage.from('supplier-invoices').upload(path, file, { contentType: file.type })
    if (error) return { error: `Upload failed: ${error.message}` }
    pdf_url = path
  }

  const { data, error } = await db.rpc('submit_supplier_invoice', {
    p: {
      po_id, supplier_ref: String(f.get('supplier_ref') ?? ''), invoice_date: String(f.get('invoice_date') ?? ''), pdf_url, lines,
      ...(opts.asAdmin ? readManual(f) : {}),
    },
  })
  if (error) {
    if (pdf_url) await db.storage.from('supplier-invoices').remove([pdf_url])
    return { error: friendly(error) }
  }
  return { id: data.id as string, inv_no: data.inv_no as string, supplier_id: po.supplier_id as string }
}

export async function signedDocUrl(db: SupabaseClient, path: string | null) {
  if (!path) return null
  const { data } = await db.storage.from('supplier-invoices').createSignedUrl(path, 600)
  return data?.signedUrl ?? null
}

export { emailSupplier }
