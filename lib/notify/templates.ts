import { money, date } from '@/lib/format'

type Inv = { invoice_no: string; total: number; due_date: string }
type Cust = { full_name: string; customer_no: string }

const first = (name: string) => name.split(' ')[0]

export function invoiceIssued(inv: Inv, balance: number, c: Cust, paybill: string | null, link: string, company: string) {
  const pay = paybill
    ? `Pay via M-Pesa Paybill ${paybill}, Account No. ${inv.invoice_no}.`
    : `Use ${inv.invoice_no} as the payment reference.`
  const sms = `${company}: Hi ${first(c.full_name)}, invoice ${inv.invoice_no} for ${money(balance)} is due ${date(inv.due_date)}. ${pay} View: ${link}`
  const subject = `Invoice ${inv.invoice_no} from ${company}`
  const text = [
    `Dear ${c.full_name},`,
    '',
    `Please find invoice ${inv.invoice_no} for ${money(inv.total)}${balance !== Number(inv.total) ? ` (balance ${money(balance)})` : ''}, due ${date(inv.due_date)}.`,
    '',
    pay,
    `Your customer number is ${c.customer_no}.`,
    '',
    `Download the invoice: ${link}`,
    '',
    `Thank you,`,
    company,
  ].join('\n')
  const html = `<p>Dear ${esc(c.full_name)},</p>
<p>Please find invoice <strong>${esc(inv.invoice_no)}</strong> for <strong>${money(balance)}</strong>, due ${date(inv.due_date)}.</p>
<table style="border:1px solid #94D769;border-radius:8px;padding:12px;margin:12px 0"><tr><td>
${paybill ? `<strong>M-Pesa Paybill:</strong> ${esc(paybill)}<br><strong>Account No.:</strong> ${esc(inv.invoice_no)}` : esc(pay)}
</td></tr></table>
<p><a href="${link}">Download the invoice (PDF)</a></p>
<p>Your customer number is ${esc(c.customer_no)}.</p>
<p>Thank you,<br>${esc(company)}</p>`
  return { sms, subject, text, html }
}

function esc(s: string) {
  return s.replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch]!)
}

export function quotationIssued(qt: { quote_no: string; total: number; valid_until: string }, c: Cust, link: string, company: string) {
  const sms = `${company}: Hi ${first(c.full_name)}, quotation ${qt.quote_no} for ${money(qt.total)} is ready. Valid until ${date(qt.valid_until)}. View: ${link}`
  const subject = `Quotation ${qt.quote_no} from ${company}`
  const text = [
    `Dear ${c.full_name},`,
    '',
    `Please find quotation ${qt.quote_no} for ${money(qt.total)}, valid until ${date(qt.valid_until)}.`,
    '',
    `Your customer number is ${c.customer_no}.`,
    '',
    `Download the quotation: ${link}`,
    '',
    `Thank you,`,
    company,
  ].join('\n')
  const html = `<p>Dear ${esc(c.full_name)},</p>
<p>Please find quotation <strong>${esc(qt.quote_no)}</strong> for <strong>${money(qt.total)}</strong>, valid until ${date(qt.valid_until)}.</p>
<p><a href="${link}">Download the quotation (PDF)</a></p>
<p>Your customer number is ${esc(c.customer_no)}.</p>
<p>Thank you,<br>${esc(company)}</p>`
  return { sms, subject, text, html }
}

export function receiptIssued(r: { receipt_no: string; total_received: number; receipt_date: string; method: string | null }, c: Cust, link: string, company: string) {
  const sms = `${company}: Hi ${first(c.full_name)}, receipt ${r.receipt_no} for ${money(r.total_received)} (${r.method ?? 'payment'}) is ready. View: ${link}`
  const subject = `Payment receipt ${r.receipt_no} from ${company}`
  const text = [
    `Dear ${c.full_name},`,
    '',
    `Thank you for your payment of ${money(r.total_received)} on ${date(r.receipt_date)}.`,
    `Your receipt number is ${r.receipt_no}.`,
    '',
    `Download the receipt: ${link}`,
    '',
    `Thank you,`,
    company,
  ].join('\n')
  const html = `<p>Dear ${esc(c.full_name)},</p>
<p>Thank you for your payment of <strong>${money(r.total_received)}</strong> on ${date(r.receipt_date)}.</p>
<p>Your receipt number is <strong>${esc(r.receipt_no)}</strong>.</p>
<p><a href="${link}">Download the receipt (PDF)</a></p>
<p>Thank you,<br>${esc(company)}</p>`
  return { sms, subject, text, html }
}

export function deliveryNoteIssued(dn: { dn_no: string; delivery_date: string; delivery_address: string | null }, c: Cust, link: string, company: string) {
  const addr = dn.delivery_address ? ` to ${dn.delivery_address}` : ''
  const sms = `${company}: Hi ${first(c.full_name)}, delivery note ${dn.dn_no} for ${date(dn.delivery_date)}${addr} is ready. View: ${link}`
  const subject = `Delivery note ${dn.dn_no} from ${company}`
  const text = [
    `Dear ${c.full_name},`,
    '',
    `Your delivery (${dn.dn_no}) is scheduled for ${date(dn.delivery_date)}${addr}.`,
    '',
    `Download the delivery note: ${link}`,
    '',
    `Thank you,`,
    company,
  ].join('\n')
  const html = `<p>Dear ${esc(c.full_name)},</p>
<p>Your delivery (<strong>${esc(dn.dn_no)}</strong>) is scheduled for ${date(dn.delivery_date)}${addr ? ` to <strong>${esc(dn.delivery_address!)}</strong>` : ''}.</p>
<p><a href="${link}">Download the delivery note (PDF)</a></p>
<p>Thank you,<br>${esc(company)}</p>`
  return { sms, subject, text, html }
}

export function paymentReceipt(p: { amount: number; code: string | null; company: string; customer: string },
  applied: { invoice_no: string; balance: number }[], credit: number) {
  const parts = [`${p.company}: Hi ${first(p.customer)}, we received ${money(p.amount)}${p.code ? ` (${p.code})` : ''}.`]
  for (const a of applied) parts.push(`Invoice ${a.invoice_no}: ${a.balance > 0 ? `balance ${money(a.balance)}` : 'paid in full'}.`)
  if (credit > 0) parts.push(`${money(credit)} is held as credit for your next order.`)
  parts.push('Thank you!')
  return parts.join(' ')
}

export function reminder(kind: 'before' | 'due' | 'overdue', inv: { invoice_no: string; due_date: string },
  balance: number, customer: string, paybill: string | null, company: string) {
  const pay = paybill ? `Pay via Paybill ${paybill}, Account ${inv.invoice_no}.` : `Reference ${inv.invoice_no}.`
  const lead = kind === 'before' ? `invoice ${inv.invoice_no} (${money(balance)}) is due ${date(inv.due_date)}.`
    : kind === 'due' ? `invoice ${inv.invoice_no} (${money(balance)}) is due today.`
    : `invoice ${inv.invoice_no} (${money(balance)}) was due ${date(inv.due_date)} and is now overdue.`
  return `${company}: Hi ${first(customer)}, a reminder that ${lead} ${pay}`
}
