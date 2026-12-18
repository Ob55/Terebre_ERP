// Turns an audit_log row into a plain sentence ("Added 10 × Detox Herbal Tonic Tea (1 x 60 g) to stock").
import { money } from '@/lib/format'

export type AuditRow = {
  id: number; created_at: string; table_name: string; record_id: string | null; action: string
  before: Record<string, unknown> | null; after: Record<string, unknown> | null; user_id: string | null
}
export type Lookups = { products: Map<string, string> }

// Child rows written alongside a main record (order lines, reservations…): hidden unless "Show details" is on.
export const DETAIL_TABLES = [
  'so_lines', 'invoice_lines', 'po_lines', 'grn_lines', 'supplier_invoice_lines', 'stock_reservations',
  'payment_allocations', 'customer_credits', 'product_price_history', 'reminders', 'notification_outbox',
]

const STATUS = (s: unknown) => String(s ?? '').replace(/_/g, ' ')
const METHOD: Record<string, string> = { mpesa: 'M-Pesa', bank: 'bank transfer', cheque: 'cheque', cash: 'cash', other: 'other' }
const num = (v: unknown) => Number(v ?? 0).toLocaleString('en-KE')

export function describe(r: AuditRow, l: Lookups): string {
  const a = r.after ?? {}, b = r.before ?? {}
  const s = { ...b, ...a } as Record<string, unknown>
  const changed = (k: string) => r.action === 'UPDATE' && JSON.stringify(a[k]) !== JSON.stringify(b[k])
  const product = (id: unknown) => l.products.get(String(id)) ?? 'a product'
  const ins = r.action === 'INSERT', del = r.action === 'DELETE'

  switch (r.table_name) {
    case 'customers':
      if (ins) return `Added customer ${s.full_name} (${s.customer_no})`
      if (changed('active')) return `${a.active ? 'Reactivated' : 'Deactivated'} customer ${s.full_name}`
      break
    case 'products':
      if (ins) return `Added product ${s.name}${s.pack_size ? ` (${s.pack_size})` : ''} at ${money(Number(s.sell_price))}`
      if (changed('sell_price')) return `Changed the price of ${s.name}${s.pack_size ? ` (${s.pack_size})` : ''} from ${money(Number(b.sell_price))} to ${money(Number(a.sell_price))}`
      break
    case 'stock_movements': {
      const q = Number(s.qty), p = product(s.product_id)
      if (del) return `Deleted a stock movement of ${num(q)} × ${p}`
      if (s.type === 'delivery') return `Took ${num(-q)} × ${p} out of stock (delivered)`
      if (s.type === 'grn') return `Received ${num(q)} × ${p} into stock (goods received)`
      if (s.type === 'reversal') return `Reversed ${num(Math.abs(q))} × ${p} (goods received undone)`
      if (s.type === 'opening') return `Set opening stock: ${num(q)} × ${p}`
      return q > 0 ? `Added ${num(q)} × ${p} to stock${s.reason && s.reason !== 'Stock added' ? ` (${String(s.reason).replace(/^Stock added: /, '')})` : ''}`
        : `Reduced stock by ${num(-q)} × ${p}${s.reason ? ` (${s.reason})` : ''}`
    }
    case 'sales_orders':
      if (ins) return `Created sales order ${s.so_no}`
      if (changed('status')) return `Sales order ${s.so_no} is now ${STATUS(a.status)}${a.cancel_reason ? ` (${a.cancel_reason})` : ''}`
      break
    case 'invoices':
      if (ins) return `Issued invoice ${s.invoice_no} for ${money(Number(s.total))}`
      if (changed('status')) return `Invoice ${s.invoice_no} is now ${STATUS(a.status)}`
      if (changed('sent_at')) return `Sent invoice ${s.invoice_no} to the customer`
      if (changed('amount_paid')) return `Invoice ${s.invoice_no}: paid so far ${money(Number(a.amount_paid))}`
      break
    case 'payments': {
      const code = s.mpesa_trans_id ?? s.reference
      if (ins) return `Recorded a payment of ${money(Number(s.amount))} by ${METHOD[String(s.method)] ?? STATUS(s.method)}${code ? ` (${code})` : ''}`
      if (changed('match_status')) return `Payment${code ? ` ${code}` : ''} of ${money(Number(s.amount))} is now ${STATUS(a.match_status)}${a.void_reason ? ` (${a.void_reason})` : ''}`
      break
    }
    case 'stk_requests':
      if (ins) return `Sent an M-Pesa prompt for ${money(Number(s.amount))} to ${String(s.phone).replace(/^254/, '0')}`
      if (changed('status')) return `M-Pesa prompt for ${money(Number(s.amount))}: ${STATUS(a.status)}${a.mpesa_receipt ? ` (${a.mpesa_receipt})` : a.result_desc && a.status !== 'success' ? ` (${a.result_desc})` : ''}`
      break
    case 'credit_notes':
      if (ins) return `Issued credit note ${s.cn_no ?? ''} for ${money(Number(s.amount))}`.replace('  ', ' ')
      break
    case 'suppliers':
      if (ins) return `Added supplier ${s.name}`
      break
    case 'purchase_orders':
      if (ins) return `Created purchase order ${s.po_no}`
      if (changed('status')) return `Purchase order ${s.po_no} is now ${STATUS(a.status)}`
      break
    case 'goods_received':
      if (ins) return `Received goods ${s.grn_no ?? ''}`.trim()
      if (changed('reversed_at') && a.reversed_at) return `Reversed goods received ${s.grn_no ?? ''}${a.reverse_reason ? ` (${a.reverse_reason})` : ''}`
      break
    case 'supplier_invoices':
      if (ins) return `Entered supplier invoice ${s.inv_no ?? ''} for ${money(Number(s.total))}`
      if (changed('status')) return `Supplier invoice ${s.inv_no ?? ''} is now ${STATUS(a.status)}`
      break
    case 'supplier_payments':
      if (ins) return `Paid a supplier ${money(Number(s.amount))}`
      break
    case 'custom_mixes':
      if (ins) return `Added custom mix ${s.name}`
      break
    case 'profiles':
      if (ins) return `New user ${s.full_name || s.email}`
      if (changed('role')) return `Changed ${s.full_name || s.email}'s role to ${STATUS(a.role)}`
      if (changed('active')) return `${a.active ? 'Reactivated' : 'Deactivated'} user ${s.full_name || s.email}`
      break
    case 'settings':
      return `Changed settings: ${Object.keys(a).filter((k) => changed(k) && k !== 'updated_at').join(', ') || 'no visible change'}`
    case 'notification_outbox':
      if (ins) return `Queued ${s.channel === 'sms' ? 'an SMS' : 'an email'} to ${s.to_address} (${STATUS(s.template)})`
      if (changed('status')) return `${s.channel === 'sms' ? 'SMS' : 'Email'} to ${s.to_address}: ${STATUS(a.status)}${a.error ? ` (${a.error})` : ''}`
      break
    case 'stock_reservations':
      if (ins) return `Reserved ${num(s.qty)} × ${product(s.product_id)} for an order`
      if (changed('released_at') && a.released_at) return `Released reserved ${num(s.qty)} × ${product(s.product_id)} (${STATUS(a.release_reason)})`
      break
  }
  const noun = r.table_name.replace(/_/g, ' ').replace(/s$/, '')
  return `${ins ? 'Created' : del ? 'Deleted' : 'Edited'} ${noun}`
}
