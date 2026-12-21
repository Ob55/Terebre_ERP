import Link from 'next/link'
import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { money } from '@/lib/format'
import { PageHeader } from '@/components/page-header'
import { DataTable, type Row } from '@/components/data-table'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { cn } from '@/lib/utils'
import { AdjustForm } from './adjust-form'
import { StockLevels } from './stock-levels'

const REF_LINK: Record<string, (id: string) => string> = {
  goods_received: (id) => `/grn/${id}`,
  sales_orders: (id) => `/sales-orders/${id}`,
}

export default async function InventoryPage(props: PageProps<'/inventory'>) {
  const me = await requireRole('admin', 'lead', 'viewer')
  const sp = await props.searchParams
  const tab = sp.tab === 'ledger' ? 'ledger' : 'levels'
  const product = typeof sp.product === 'string' ? sp.product : null
  const supabase = await createClient()

  if (tab === 'ledger') {
    let q = supabase.from('stock_movements').select('id, created_at, txn_date, qty, type, reason, ref_table, ref_id, manual_reason, products(name, sku)')
      .order('created_at', { ascending: false }).limit(3000)
    if (product) q = q.eq('product_id', product)
    const { data } = await q
    const rows: Row[] = (data ?? []).map((m) => {
      const p = m.products as unknown as { name: string; sku: string }
      return {
        id: m.id, _href: m.ref_table && m.ref_id && REF_LINK[m.ref_table] ? REF_LINK[m.ref_table](m.ref_id) : null,
        date: m.created_at, product: p.name, sku: p.sku, type: m.type, qty: Number(m.qty), reason: m.reason ?? m.manual_reason ?? '',
      }
    })
    return (
      <div>
        <Header tab={tab} />
        {product && <p className="mb-3 text-sm">Showing one product. <Link href="/inventory?tab=ledger" className="underline">Show all</Link></p>}
        <DataTable filename="stock-ledger" searchPlaceholder="Search product or reason" rows={rows} columns={[
          { key: 'date', header: 'When', kind: 'date' }, { key: 'product', header: 'Product' }, { key: 'sku', header: 'SKU' },
          { key: 'type', header: 'Movement', kind: 'status' }, { key: 'qty', header: 'Qty', kind: 'number' }, { key: 'reason', header: 'Reason' },
        ]} />
      </div>
    )
  }

  const [{ data: stock }, { data: costs }] = await Promise.all([
    supabase.from('v_stock').select('*').eq('active', true).order('name'),
    supabase.from('products').select('id, cost_price').eq('type', 'stock'),
  ])
  const cost = new Map((costs ?? []).map((c) => [c.id, Number(c.cost_price)]))
  const low = (stock ?? []).filter((s) => s.is_low)
  const value = (stock ?? []).reduce((s, x) => s + Math.max(0, Number(x.on_hand)) * (cost.get(x.product_id) ?? 0), 0)
  const rows: Row[] = (stock ?? []).map((s) => ({
    id: s.product_id, _href: `/inventory?tab=ledger&product=${s.product_id}`, sku: s.sku, name: s.name, line: s.line, pack: s.pack_size,
    on_hand: Number(s.on_hand), reserved: Number(s.reserved), available: Number(s.available), reorder: Number(s.low_stock_level),
    status: s.is_low ? 'low_stock' : 'active',
  }))
  return (
    <div className="space-y-6">
      <Header tab={tab} />
      <div className="grid gap-4 sm:grid-cols-3">
        {[['Products in stock', String((stock ?? []).length)], ['Low or out of stock', String(low.length)], ['Stock value at cost', money(value)]].map(([k, v]) => (
          <Card key={k}><CardContent className="pt-6"><p className="text-sm text-muted-foreground">{k}</p><p className="text-2xl font-semibold tabular-nums">{v}</p></CardContent></Card>
        ))}
      </div>
      {low.length > 0 && me.role !== 'viewer' && (
        <div className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm">
          Low stock: {low.map((l, k) => <span key={l.product_id}>{k > 0 && ', '}<Link href={`/purchase-orders/new?product=${l.product_id}`} className="font-medium underline">{l.name} ({Number(l.available)})</Link></span>)}. Click one to order it.
        </div>
      )}
      <StockLevels canAdd={me.role === 'admin'} rows={rows} columns={[
        { key: 'sku', header: 'SKU' }, { key: 'name', header: 'Product' }, { key: 'line', header: 'Line' }, { key: 'pack', header: 'Pack' },
        { key: 'on_hand', header: 'On hand', kind: 'number' }, { key: 'reserved', header: 'Reserved', kind: 'number' },
        { key: 'available', header: 'Available', kind: 'number' }, { key: 'reorder', header: 'Reorder at', kind: 'number' }, { key: 'status', header: 'Status', kind: 'status' },
      ]} />
      {me.role === 'admin' && (
        <Card>
          <CardHeader><CardTitle>Adjust stock (Admin)</CardTitle></CardHeader>
          <CardContent><AdjustForm products={(stock ?? []).map((s) => ({ id: s.product_id, label: `${s.name} (${Number(s.on_hand)} on hand)` }))} /></CardContent>
        </Card>
      )}
    </div>
  )
}

function Header({ tab }: { tab: string }) {
  return (
    <>
      <PageHeader title="Inventory" description="On hand = received minus delivered. Reserved = on open sales orders. Available = on hand minus reserved." />
      <nav className="mb-4 flex gap-1">
        {[['levels', 'Stock levels'], ['ledger', 'Movements']].map(([k, l]) => (
          <Link key={k} href={`/inventory?tab=${k}`} className={cn('rounded-xl px-3 py-1.5 text-sm transition-shadow', k === tab ? 'bg-background font-medium text-foreground neu-pressed' : 'text-muted-foreground hover:text-foreground hover:neu-raised-sm')}>{l}</Link>
        ))}
      </nav>
    </>
  )
}
