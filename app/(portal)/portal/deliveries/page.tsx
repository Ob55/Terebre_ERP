import Link from 'next/link'
import { redirect } from 'next/navigation'
import { getProfile } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { date as formatDate } from '@/lib/format'

export const metadata = { title: 'My Deliveries' }

export default async function PortalDeliveries() {
  const profile = await getProfile()
  if (!profile || profile.role !== 'customer') redirect('/login')

  const db = await createClient()
  const { data: dns } = await db.from('delivery_notes')
    .select('id, dn_no, delivery_date, status')
    .eq('customer_id', profile.customer_id!)
    .order('delivery_date', { ascending: false })

  return (
    <div>
      <h1 className="text-xl font-semibold">Delivery Notes</h1>

      {!dns?.length ? (
        <p className="mt-6 text-muted-foreground">No delivery notes yet.</p>
      ) : (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-sm [&_td]:pr-3 [&_td]:whitespace-nowrap [&_th]:pr-3 [&_th]:whitespace-nowrap">
            <thead>
              <tr className="border-b text-left text-muted-foreground">
                <th className="pb-2 font-medium">DN #</th>
                <th className="hidden pb-2 font-medium sm:table-cell">Date</th>
                <th className="pb-2 font-medium">Status</th>
                <th className="pb-2 font-medium">PDF</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {dns.map((dn) => (
                <tr key={dn.id}>
                  <td className="py-2.5 font-medium">{dn.dn_no}<span className="block text-xs font-normal text-muted-foreground sm:hidden">{formatDate(dn.delivery_date)}</span></td>
                  <td className="hidden py-2.5 sm:table-cell">{formatDate(dn.delivery_date)}</td>
                  <td className="py-2.5">
                    <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium ${
                      dn.status === 'delivered' ? 'bg-green-50 text-green-700'
                        : dn.status === 'in_transit' ? 'bg-blue-50 text-blue-700'
                        : 'bg-amber-50 text-amber-700'
                    }`}>
                      {dn.status.replace("_", " ")}
                    </span>
                  </td>
                  <td className="py-2.5">
                    <Link href={`/api/delivery-notes/${dn.id}/pdf`}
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
