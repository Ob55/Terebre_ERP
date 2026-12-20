import { notFound } from 'next/navigation'
import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { money, date, dateTime } from '@/lib/format'
import { PageHeader } from '@/components/page-header'
import { StatusBadge } from '@/components/status-badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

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

  return (
    <div className="max-w-2xl">
      <PageHeader title={`Voucher ${v.code}`}>
        <StatusBadge status={expired && v.status === 'active' ? 'expired' : v.status} />
      </PageHeader>

      <Card>
        <CardHeader><CardTitle>Details</CardTitle></CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2 text-sm">
          <div><p className="text-muted-foreground">Code</p><p className="font-mono text-lg font-bold">{v.code}</p></div>
          <div><p className="text-muted-foreground">Original value</p><p className="font-semibold">{money(v.original_value)}</p></div>
          <div><p className="text-muted-foreground">Remaining balance</p><p className="font-semibold">{money(v.balance)}</p></div>
          <div><p className="text-muted-foreground">Expires</p><p>{date(v.expires_at)}</p></div>
          <div><p className="text-muted-foreground">Buyer</p><p>{(v.customers as unknown as { full_name: string } | null)?.full_name ?? v.buyer_name ?? '-'}</p></div>
          <div><p className="text-muted-foreground">Recipient</p><p>{v.recipient_name ?? '-'}</p></div>
          {v.recipient_phone && <div><p className="text-muted-foreground">Recipient phone</p><p>{v.recipient_phone}</p></div>}
          {v.recipient_email && <div><p className="text-muted-foreground">Recipient email</p><p>{v.recipient_email}</p></div>}
          {v.message && <div className="sm:col-span-2"><p className="text-muted-foreground">Gift message</p><p className="italic">&ldquo;{v.message}&rdquo;</p></div>}
          {v.redeemed_at && <div><p className="text-muted-foreground">Redeemed at</p><p>{dateTime(v.redeemed_at)}</p></div>}
          <div><p className="text-muted-foreground">Created</p><p>{dateTime(v.created_at)}</p></div>
        </CardContent>
      </Card>
    </div>
  )
}
