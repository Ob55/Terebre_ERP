import Link from 'next/link'
import { redirect } from 'next/navigation'
import { getProfile } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { date as formatDate, money } from '@/lib/format'

export const metadata = { title: 'My Invoices' }

export default async function PortalInvoices() {
  const profile = await getProfile()
  if (!profile || profile.role !== 'customer') redirect('/login')

  const db = await createClient()
  const { data: invoices } = await db.from('invoices')
    .select('id, invoice_no, invoice_date, due_date, total, status')
    .eq('customer_id', profile.customer_id!)
    .order('invoice_date', { ascending: false })

  return (
    <div>
      <h1 className="text-xl font-semibold">Invoices</h1>

      {!invoices?.length ? (
        <p className="mt-6 text-muted-foreground">No invoices yet.</p>
      ) : (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-sm [&_td]:pr-3 [&_td]:whitespace-nowrap [&_th]:pr-3 [&_th]:whitespace-nowrap">
            <thead>
              <tr className="border-b text-left text-muted-foreground">
                <th className="pb-2 font-medium">Invoice #</th>
                <th className="hidden pb-2 font-medium sm:table-cell">Date</th>
                <th className="hidden pb-2 font-medium sm:table-cell">Due</th>
                <th className="pb-2 text-right font-medium">Amount</th>
                <th className="pb-2 font-medium">Status</th>
                <th className="pb-2 font-medium">PDF</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {invoices.map((inv) => (
                <tr key={inv.id}>
                  <td className="py-2.5 font-medium">{inv.invoice_no}<span className="block text-xs font-normal text-muted-foreground sm:hidden">{formatDate(inv.invoice_date)}</span></td>
                  <td className="hidden py-2.5 sm:table-cell">{formatDate(inv.invoice_date)}</td>
                  <td className="hidden py-2.5 sm:table-cell">{formatDate(inv.due_date)}</td>
                  <td className="py-2.5 text-right">{money(inv.total)}</td>
                  <td className="py-2.5">
                    <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium ${
                      inv.status === 'paid' ? 'bg-green-50 text-green-700'
                        : inv.status === 'overdue' ? 'bg-red-50 text-red-700'
                        : 'bg-amber-50 text-amber-700'
                    }`}>
                      {inv.status.replace("_", " ")}
                    </span>
                  </td>
                  <td className="py-2.5">
                    <Link href={`/api/invoices/${inv.id}/pdf`}
                          className="text-primary underline-offset-4 hover:underline"
                          target="_blank">
                      Download
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
