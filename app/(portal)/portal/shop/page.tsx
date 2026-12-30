import Link from 'next/link'
import { redirect } from 'next/navigation'
import { ChevronRight } from 'lucide-react'
import { getFreshProfile } from '@/lib/auth'
import { createAdminClient } from '@/lib/supabase/admin'
import { shopProducts } from '@/lib/shop/patient'
import { Shop } from './shop'

export const metadata = { title: 'Shop' }

type Unpaid = { web_key: string; so_no: string; payment_codes: { status: string }[]; invoices: { total: number; status: string }[] }

export default async function ShopPage({ searchParams }: { searchParams: Promise<{ add?: string | string[] }> }) {
  // Read from the database, not the login token: the admin client below skips the usual access rules.
  const me = await getFreshProfile()
  if (!me?.active || me.role !== 'customer') redirect('/login')
  const { add } = await searchParams
  const db = createAdminClient()
  const [products, { data: customer }, { data: orders }] = await Promise.all([
    shopProducts(db),
    db.from('customers').select('location').eq('id', me.customer_id!).single(),
    db.from('sales_orders').select('web_key, so_no, payment_codes(status), invoices(total, status)')
      .eq('customer_id', me.customer_id!).eq('source', 'web').eq('status', 'open').order('created_at', { ascending: false }).limit(20),
  ])
  const unpaid = ((orders ?? []) as unknown as Unpaid[]).filter((o) => o.invoices[0] && !['paid', 'void'].includes(o.invoices[0].status))

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold">Shop</h1>
        <p className="mt-1 text-sm text-muted-foreground">Choose your products, then pay to our Paybill.</p>
      </div>
      {unpaid.length > 0 && (
        <section className="rounded-xl border bg-white p-5 shadow-sm">
          <h2 className="text-base font-semibold">Waiting for payment</h2>
          <ul className="mt-2 divide-y">
            {unpaid.map((o) => (
              <li key={o.web_key}>
                <Link href={`/portal/shop/${o.web_key}`} className="flex min-h-12 items-center justify-between gap-3 py-2 text-sm hover:underline">
                  <span><strong className="font-medium">{o.so_no}</strong> · Ksh {Number(o.invoices[0].total).toLocaleString('en-KE')}
                    {o.payment_codes.some((c) => c.status === 'pending') && ' · checking your code'}</span>
                  <ChevronRight className="size-4 text-muted-foreground" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      <Shop key={String(add ?? '')} products={products} added={String(add ?? '').split(',')} location={customer?.location ?? ''} />
    </div>
  )
}
