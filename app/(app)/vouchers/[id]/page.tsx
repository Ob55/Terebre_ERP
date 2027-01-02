import { notFound } from 'next/navigation'
import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { date, money } from '@/lib/format'
import { Facts, Panel, RecordHero, Split, Timeline } from '@/components/record'

export const metadata = { title: 'Gift Voucher' }

export default async function VoucherDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  await requireRole('admin', 'lead', 'finance')
  const supabase = await createClient()
  const { data: v } = await supabase.from('gift_vouchers')
    .select('*, customers!gift_vouchers_buyer_customer_id_fkey(full_name)')
    .eq('id', id).single()
  if (!v) notFound()

  const expired = new Date(v.expires_at) < new Date()

  const buyer = (v.customers as unknown as { full_name: string } | null)?.full_name ?? v.buyer_name

  return (
    <div className="space-y-6">
      <RecordHero back={{ href: '/vouchers', label: 'Gift vouchers' }} label="Gift voucher" title={<span className="font-mono">{v.code}</span>} status={expired && v.status === 'active' ? 'expired' : v.status}
        meta={[`expires ${date(v.expires_at)}`]} amountLabel={`Left of ${money(v.original_value)}`} amount={money(v.balance)} />
      <Split aside={
        <Panel title="What happened">
          <Timeline steps={[{ at: v.created_at, title: 'Voucher created', by: buyer }, v.redeemed_at && { at: v.redeemed_at, title: 'Redeemed' }]} />
        </Panel>
      }>
        <Panel title="Voucher details">
          <Facts wide items={[
            ['Original value', money(v.original_value)], ['Remaining balance', money(v.balance)], ['Expires', date(v.expires_at)], ['Buyer', buyer ?? '-'], ['Recipient', v.recipient_name ?? '-'],
            ['Recipient phone', v.recipient_phone], ['Recipient email', v.recipient_email],
          ]} />
          {v.message && <blockquote className="mt-6 max-w-[65ch] rounded-xl bg-accent p-5 text-lg">&ldquo;{v.message}&rdquo;</blockquote>}
        </Panel>
      </Split>
    </div>
  )
}
