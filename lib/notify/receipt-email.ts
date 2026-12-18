// Payment receipt email laid out like a document: company details with the logo on the right,
// who paid and how, the products paid for, totals and what is still owed.
import { money, date } from '@/lib/format'

export type ReceiptDoc = {
  company: { name: string; address: string | null; phone: string | null; email: string | null; kra_pin: string | null; paybill: string | null; logo: string }
  receiptNo: string
  paidAt: string
  method: string
  amount: number
  customer: { name: string; no: string; phone: string }
  invoices: { invoice_no: string; total: number; balance: number; lines: { description: string; qty: number; unit_price: number; total: number }[] }[]
  credit: number
}

const esc = (s: unknown) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!)
const qty = (n: number) => n.toLocaleString('en-KE', { maximumFractionDigits: 2 })

// The logo as an absolute URL email clients can load (never localhost).
export function logoUrl(stored: string | null | undefined) {
  if (stored) return stored
  const site = process.env.NEXT_PUBLIC_SITE_URL ?? ''
  const base = !site || /localhost|127\.0\.0\.1/.test(site) ? 'https://erp-system.terebra.africa' : site.replace(/\/$/, '')
  return `${base}/brand/logo.png`
}

export function receiptEmail(d: ReceiptDoc) {
  const ink = '#111827', muted = '#6b7280', line = '#e5e7eb', green = '#94D769', dark = '#2f5d1f'
  const balance = d.invoices.reduce((s, i) => s + i.balance, 0)
  const contact = [d.company.address, d.company.phone, d.company.email].filter(Boolean).map(esc).join(' · ')
  const rows = d.invoices.map((inv) => `
    ${d.invoices.length > 1 ? `<tr><td colspan="4" style="padding:14px 0 4px;font-size:12px;color:${muted};text-transform:uppercase;letter-spacing:.04em">Invoice ${esc(inv.invoice_no)}</td></tr>` : ''}
    ${inv.lines.map((l) => `<tr>
      <td style="padding:10px 0;border-bottom:1px solid ${line}">${esc(l.description)}</td>
      <td style="padding:10px 0;border-bottom:1px solid ${line};text-align:right">${qty(l.qty)}</td>
      <td style="padding:10px 0;border-bottom:1px solid ${line};text-align:right">${money(l.unit_price)}</td>
      <td style="padding:10px 0;border-bottom:1px solid ${line};text-align:right">${money(l.total)}</td></tr>`).join('')}`).join('')
  const invTotal = d.invoices.reduce((s, i) => s + i.total, 0)

  const html = `<!doctype html><html><body style="margin:0;background:#f3f4f6;font-family:Arial,Helvetica,sans-serif;color:${ink}">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f3f4f6;padding:24px 12px"><tr><td align="center">
<table role="presentation" width="640" cellpadding="0" cellspacing="0" style="max-width:640px;width:100%;background:#ffffff;border-radius:12px;overflow:hidden;border:1px solid ${line}">
  <tr><td style="height:6px;background:${green}"></td></tr>
  <tr><td style="padding:28px 32px 8px">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
      <td valign="top">
        <div style="font-size:22px;font-weight:bold">Payment receipt</div>
        <div style="margin-top:6px;font-size:14px;font-weight:bold">${esc(d.company.name)}</div>
        ${contact ? `<div style="margin-top:2px;font-size:12px;color:${muted}">${contact}</div>` : ''}
        ${d.company.kra_pin ? `<div style="font-size:12px;color:${muted}">KRA PIN ${esc(d.company.kra_pin)}</div>` : ''}
      </td>
      <td valign="top" align="right" style="width:180px"><img src="${esc(d.company.logo)}" alt="${esc(d.company.name)}" height="56" style="display:block;height:56px;width:auto;max-width:180px;border:0"></td>
    </tr></table>
  </td></tr>
  <tr><td style="padding:16px 32px 0">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f9fafb;border:1px solid ${line};border-radius:10px"><tr>
      <td valign="top" style="padding:14px 16px;width:50%">
        <div style="font-size:11px;color:${muted};text-transform:uppercase;letter-spacing:.04em">Received from</div>
        <div style="margin-top:4px;font-size:14px;font-weight:bold">${esc(d.customer.name)}</div>
        <div style="font-size:12px;color:${muted}">Customer ${esc(d.customer.no)} · ${esc(d.customer.phone)}</div>
      </td>
      <td valign="top" style="padding:14px 16px;width:50%">
        <div style="font-size:11px;color:${muted};text-transform:uppercase;letter-spacing:.04em">Payment</div>
        <div style="margin-top:4px;font-size:14px;font-weight:bold">${money(d.amount)}</div>
        <div style="font-size:12px;color:${muted}">${esc(d.method)}${d.receiptNo ? ` · <span style="font-family:monospace;color:${ink}">${esc(d.receiptNo)}</span>` : ''}<br>${esc(date(d.paidAt))}</div>
      </td>
    </tr></table>
  </td></tr>
  <tr><td style="padding:20px 32px 0">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="font-size:13px;border-collapse:collapse">
      <tr style="color:${muted};font-size:11px;text-transform:uppercase;letter-spacing:.04em">
        <td style="padding:0 0 8px;border-bottom:2px solid ${ink}">Product</td>
        <td style="padding:0 0 8px;border-bottom:2px solid ${ink};text-align:right">Qty</td>
        <td style="padding:0 0 8px;border-bottom:2px solid ${ink};text-align:right">Unit price</td>
        <td style="padding:0 0 8px;border-bottom:2px solid ${ink};text-align:right">Total</td>
      </tr>
      ${rows || `<tr><td colspan="4" style="padding:10px 0;color:${muted}">Payment on account</td></tr>`}
    </table>
  </td></tr>
  <tr><td style="padding:12px 32px 0">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="font-size:13px">
      ${d.invoices.length ? `<tr><td style="padding:4px 0;color:${muted}" align="right">Order total</td><td style="padding:4px 0;width:140px" align="right">${money(invTotal)}</td></tr>` : ''}
      <tr><td style="padding:4px 0;color:${muted}" align="right">Paid now</td><td style="padding:4px 0" align="right">${money(d.amount)}</td></tr>
      ${d.credit > 0 ? `<tr><td style="padding:4px 0;color:${muted}" align="right">Held as credit</td><td style="padding:4px 0" align="right">${money(d.credit)}</td></tr>` : ''}
      <tr><td style="padding:10px 0 0;font-size:15px;font-weight:bold" align="right">Balance due</td>
          <td style="padding:10px 0 0;font-size:15px;font-weight:bold" align="right">${balance > 0 ? money(balance) : `<span style="color:${dark}">Paid in full</span>`}</td></tr>
    </table>
  </td></tr>
  <tr><td style="padding:24px 32px 28px">
    <div style="border-top:1px solid ${line};padding-top:16px;font-size:12px;color:${muted};line-height:1.6">
      Thank you for your payment.${balance > 0 && d.company.paybill ? ` To pay the balance, use M-Pesa Paybill <b style="color:${ink}">${esc(d.company.paybill)}</b>, Account No. <b style="color:${ink}">${esc(d.invoices.find((i) => i.balance > 0)?.invoice_no ?? '')}</b>.` : ''}
      <br>Keep this email as your receipt.
    </div>
  </td></tr>
</table>
<div style="margin-top:12px;font-size:11px;color:#9ca3af">${esc(d.company.name)}</div>
</td></tr></table></body></html>`
  return { subject: `Payment receipt${d.receiptNo ? ` ${d.receiptNo}` : ''} from ${d.company.name}`, html }
}
