// Sends one sample of every email the system sends, with made-up data, so you can see how they look.
// Goes straight through SMTP (nothing is written to the database).
//   npx tsx --env-file=.env.local scripts/sample-emails.ts you@example.com
import nodemailer from 'nodemailer'
import { readFileSync } from 'node:fs'
import { invoiceIssued, paymentReceipt } from '@/lib/notify/templates'
import { isTestAddress } from '@/lib/notify/test-address'
import { logoUrl, receiptEmail } from '@/lib/notify/receipt-email'

const to = process.argv[2]
if (!to || isTestAddress(to)) { console.error('Give a real address: npx tsx --env-file=.env.local scripts/sample-emails.ts you@example.com'); process.exit(1) }
const from = process.env.SMTP_FROM
if (!from || !process.env.SMTP_HOST) { console.error('SMTP_* is not set in .env.local'); process.exit(1) }

const site = 'https://erp-system.terebra.africa'
const company = 'Terebra Agri Services'
const paybill = '600977'
const customer = { full_name: 'Brian Mwangi', customer_no: 'C-0001' }
const inv = { invoice_no: 'TB-2026-0001', total: 16000, due_date: '2026-12-25' }
const due = new Date(Date.now() + 7 * 864e5).toISOString().slice(0, 10)
inv.due_date = due

const port = Number(process.env.SMTP_PORT || 587)
const t = nodemailer.createTransport({ host: process.env.SMTP_HOST, port, secure: port === 465, auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } })
const authHtml = (file: string) => readFileSync(`supabase/templates/${file}`, 'utf8')
  .replaceAll('{{ .SiteURL }}', site).replaceAll('{{ .TokenHash }}', 'sample')

const invoice = invoiceIssued(inv, inv.total, customer, paybill, `${site}/login`, company)
const receipt = paymentReceipt({ amount: 16000, code: 'TLI4ABC12X', company, customer: customer.full_name }, [{ invoice_no: inv.invoice_no, balance: 0 }], 0)
const receiptDoc = receiptEmail({
  company: { name: 'Terebra Agri Services Limited', address: 'Nairobi, Kenya', phone: null, email: 'noreply@terebra.africa', kra_pin: null, paybill, logo: logoUrl(null) },
  receiptNo: 'TLI4ABC12X', paidAt: new Date().toISOString(), method: 'M-Pesa', amount: 20000,
  customer: { name: customer.full_name, no: customer.customer_no, phone: '07XX XXX XXX' },
  invoices: [{ invoice_no: inv.invoice_no, total: 20000, balance: 0, lines: [
    { description: 'Joint Comfort Herbal Tonic Tea (4 x 60 g)', qty: 1, unit_price: 16000, total: 16000 },
    { description: 'Detox Herbal Tonic Tea (1 x 60 g)', qty: 1, unit_price: 4000, total: 4000 },
  ] }],
  credit: 0,
})
const samples = [
  { subject: invoice.subject, text: invoice.text, html: invoice.html },
  { subject: receiptDoc.subject, text: receipt, html: receiptDoc.html },
  { subject: `Your statement from ${company}`, text: `Dear ${customer.full_name},\n\nYour statement for 2026-12-18 to ${due} is here: ${site}/login\n\nThank you,\n${company}` },
  { subject: "You're invited to Terebra ERP", html: authHtml('invite.html') },
  { subject: 'Reset your Terebra ERP password', html: authHtml('recovery.html') },
]
const only = process.argv.find((a) => a.startsWith('--only='))?.slice(7)
async function main() {
  for (const s of samples.filter((x) => !only || x.subject.toLowerCase().includes(only))) {
    const info = await t.sendMail({ from, to, subject: `[Sample] ${s.subject}`, text: s.text, html: s.html })
    console.log(`Sent: ${s.subject} -> ${info.accepted.join(', ')}`)
  }
}
main().catch((e) => { console.error(e instanceof Error ? e.message : e); process.exit(1) })
