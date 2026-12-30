import Link from 'next/link'
import { redirect } from 'next/navigation'
import { getProfile } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { date as formatDate, money } from '@/lib/format'

export const metadata = { title: 'My Receipts' }

export default async function PortalReceipts() {
  const profile = await getProfile()
  if (!profile || profile.role !== 'customer') redirect('/login')

  const db = await createClient()
  const { data: receipts } = await db.from('receipts')
    .select('id, receipt_no, receipt_date, total_received')
    .eq('customer_id', profile.customer_id!)
    .order('receipt_date', { ascending: false })

  return (
    <div>
      <h1 className="text-xl font-semibold">Receipts</h1>

      {!receipts?.length ? (
        <p className="mt-6 text-muted-foreground">No receipts yet.</p>
      ) : (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-sm [&_td]:pr-3 [&_td]:whitespace-nowrap [&_th]:pr-3 [&_th]:whitespace-nowrap">
            <thead>
              <tr className="border-b text-left text-muted-foreground">
                <th className="pb-2 font-medium">Receipt #</th>
                <th className="hidden pb-2 font-medium sm:table-cell">Date</th>
                <th className="pb-2 text-right font-medium">Amount</th>
                <th className="pb-2 font-medium">PDF</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {receipts.map((r) => (
                <tr key={r.id}>
                  <td className="py-2.5 font-medium">{r.receipt_no}<span className="block text-xs font-normal text-muted-foreground sm:hidden">{formatDate(r.receipt_date)}</span></td>
                  <td className="hidden py-2.5 sm:table-cell">{formatDate(r.receipt_date)}</td>
                  <td className="py-2.5 text-right">{money(r.total_received)}</td>
                  <td className="py-2.5">
                    <Link href={`/api/receipts/${r.id}/pdf`}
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
