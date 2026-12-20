import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { PageHeader } from '@/components/page-header'
import { DataTable, type Row } from '@/components/data-table'
import { money, date } from '@/lib/format'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import Link from 'next/link'
import { Button } from '@/components/ui/button'

export const metadata = { title: 'Gift Vouchers' }

export default async function VouchersPage() {
  await requireRole('admin', 'lead', 'finance')
  const supabase = await createClient()

  const [{ data }, { data: summary }] = await Promise.all([
    supabase.from('gift_vouchers')
      .select('*, customers!gift_vouchers_buyer_customer_id_fkey(full_name)')
      .order('created_at', { ascending: false }).limit(500),
    supabase.from('v_voucher_summary').select('*').single(),
  ])

  const rows: Row[] = (data ?? []).map((v) => ({
    id: v.id,
    code: v.code,
    value: money(v.original_value),
    balance: money(v.balance),
    buyer: (v.customers as unknown as { full_name: string } | null)?.full_name ?? v.buyer_name ?? '-',
    recipient: v.recipient_name ?? '-',
    status: v.status,
    expires: date(v.expires_at),
    created: date(v.created_at),
  }))

  return (
    <div>
      <PageHeader title="Gift Vouchers" description="Create and manage gift vouchers.">
        <Link href="/vouchers/new"><Button>New voucher</Button></Link>
      </PageHeader>

      <div className="mb-6 grid gap-3 sm:grid-cols-4">
        <Card><CardContent className="pt-5">
          <p className="text-xs text-muted-foreground">Active vouchers</p>
          <p className="text-2xl font-semibold tabular-nums">{summary?.active_vouchers ?? 0}</p>
        </CardContent></Card>
        <Card><CardContent className="pt-5">
          <p className="text-xs text-muted-foreground">Active balance</p>
          <p className="text-2xl font-semibold tabular-nums">{money(summary?.active_balance ?? 0)}</p>
        </CardContent></Card>
        <Card><CardContent className="pt-5">
          <p className="text-xs text-muted-foreground">Redeemed</p>
          <p className="text-2xl font-semibold tabular-nums">{summary?.redeemed_vouchers ?? 0}</p>
        </CardContent></Card>
        <Card><CardContent className="pt-5">
          <p className="text-xs text-muted-foreground">Redeemed value</p>
          <p className="text-2xl font-semibold tabular-nums">{money(summary?.redeemed_value ?? 0)}</p>
        </CardContent></Card>
      </div>

      <DataTable filename="gift-vouchers" searchPlaceholder="Search code or recipient" rows={rows} columns={[
        { key: 'code', header: 'Code' },
        { key: 'value', header: 'Value', kind: 'money' },
        { key: 'balance', header: 'Balance', kind: 'money' },
        { key: 'buyer', header: 'Buyer' },
        { key: 'recipient', header: 'Recipient' },
        { key: 'status', header: 'Status', kind: 'status' },
        { key: 'expires', header: 'Expires' },
      ]} />
    </div>
  )
}
