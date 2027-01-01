import Link from 'next/link'
import { redirect } from 'next/navigation'
import { getProfile } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { date as formatDate, money } from '@/lib/format'
import { FileText } from 'lucide-react'

export const metadata = { title: 'My Invoices' }

export default async function PortalInvoices() {
  const profile = await getProfile()
  if (!profile || profile.role !== 'customer') redirect('/login')

  const db = await createClient()
  const { data: invoices } = await db.from('invoices')
    .select('id, invoice_no, invoice_date, total, amount_paid, status')
    .eq('customer_id', profile.customer_id!)
    .order('invoice_date', { ascending: false })

  const isPaid = (inv: { status: string }) => inv.status === 'paid'

  return (
    <div>
      <h1 className="text-xl font-semibold">Invoices</h1>
      <p className="mt-1 text-sm text-muted-foreground">Your purchase history with Terebra Botanicals</p>

      {!invoices?.length ? (
        <p className="mt-8 text-center text-muted-foreground">No invoices yet.</p>
      ) : (
        <ul className="mt-5 space-y-2">
          {invoices.map((inv) => (
            <li key={inv.id}>
              <Link
                href={`/api/invoices/${inv.id}/pdf`}
                target="_blank"
                className="flex items-center gap-3 rounded-xl border bg-white p-4 transition-shadow hover:shadow-sm"
              >
                <div className="grid size-10 shrink-0 place-items-center rounded-lg bg-[#e8f5e0]">
                  <FileText className="size-5 text-[#3F7A22]" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold">{inv.invoice_no}</p>
                  <p className="text-xs text-muted-foreground">{formatDate(inv.invoice_date)}</p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-bold tabular-nums">{money(inv.total)}</p>
                  <span className={`mt-0.5 inline-block rounded-full px-2 py-0.5 text-[11px] font-medium ${
                    isPaid(inv) ? 'bg-green-50 text-green-700' : 'bg-amber-50 text-amber-700'
                  }`}>
                    {isPaid(inv) ? 'Paid' : 'Unpaid'}
                  </span>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
