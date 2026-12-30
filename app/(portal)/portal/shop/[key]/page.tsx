import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { ArrowLeft } from 'lucide-react'
import { getFreshProfile } from '@/lib/auth'
import { createAdminClient } from '@/lib/supabase/admin'
import { accountName } from '@/lib/shop/patient'
import { checkOrder } from '../actions'
import { Pay } from './pay'

export const metadata = { title: 'Pay for your order' }

export default async function OrderPage({ params }: { params: Promise<{ key: string }> }) {
  const me = await getFreshProfile()
  if (!me?.active || me.role !== 'customer') redirect('/login')
  const { key } = await params
  const order = await checkOrder(key)                     // null unless it is this patient's own order
  if (!order) notFound()
  const db = createAdminClient()
  const [{ data: st }, { data: customer }] = await Promise.all([
    db.from('settings').select('paybill_no').eq('id', 1).single(),
    db.from('customers').select('full_name').eq('id', me.customer_id!).single(),
  ])
  return (
    <div className="mx-auto max-w-xl space-y-6">
      <Link href="/portal/shop" className="inline-flex min-h-10 items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" /> Shop</Link>
      <Pay orderKey={key} first={order} paybill={st?.paybill_no ?? null} account={accountName(customer?.full_name ?? '')} />
    </div>
  )
}
