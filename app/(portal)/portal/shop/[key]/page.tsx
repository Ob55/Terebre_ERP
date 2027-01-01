import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { ArrowLeft } from 'lucide-react'
import { getFreshProfile } from '@/lib/auth'
import { createAdminClient } from '@/lib/supabase/admin'
import { payState } from '@/lib/mpesa/portal'
import { displayPhone } from '@/lib/phone'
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
  const [{ data: st }, { data: customer }, { data: so }] = await Promise.all([
    db.from('settings').select('paybill_no').eq('id', 1).single(),
    db.from('customers').select('full_name, phone').eq('id', me.customer_id!).single(),
    db.from('sales_orders').select('invoices(id)').eq('web_key', key).eq('customer_id', me.customer_id!).single(),
  ])
  const invoiceId = (so?.invoices as unknown as { id: string }[] | undefined)?.[0]?.id
  const prompt = invoiceId ? await payState(db, me.customer_id!, invoiceId) : null
  return (
    <div className="space-y-4">
      <Link href="/portal/shop" className="inline-flex min-h-10 items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" /> Shop</Link>
      <Pay orderKey={key} first={order} paybill={st?.paybill_no ?? null} account={accountName(customer?.full_name ?? '')}
           prompt={invoiceId && prompt ? { invoiceId, first: prompt, phone: displayPhone(customer?.phone) } : null} />
    </div>
  )
}
