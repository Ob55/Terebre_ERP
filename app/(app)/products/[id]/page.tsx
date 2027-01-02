import { notFound } from 'next/navigation'
import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { ProductForm, type Product } from '../product-form'
import { Table, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { date, money } from '@/lib/format'
import { Panel, RecordHero, Split, Sums } from '@/components/record'
import { PagedBody } from '@/components/pager'

export default async function ProductPage(props: PageProps<'/products/[id]'>) {
  const me = await requireRole('admin', 'lead', 'viewer')
  const { id } = await props.params
  const supabase = await createClient()
  const [{ data: product }, { data: history }, { data: stock }, { data: lines }] = await Promise.all([
    supabase.from('products').select('id, name, sku, line, sell_price, cost_price, pack_size, unit, active, type, low_stock_level, description, product_line, sell_online, min_order_qty, member_discount_pct, cleared_for_sale, kebs_permit_ref, image_url').eq('id', id).maybeSingle(),
    supabase.from('product_price_history').select('id, effective_from, cost_price, sell_price').eq('product_id', id).order('effective_from', { ascending: false }),
    supabase.from('v_stock').select('on_hand, reserved, available').eq('product_id', id).maybeSingle(),
    supabase.from('products').select('line'),
  ])
  if (!product) notFound()

  return (
    <div className="space-y-6">
      <RecordHero back={{ href: '/products', label: 'Products' }} label={product.sku} title={product.name} status={product.active ? 'active' : 'inactive'}
        meta={[product.pack_size, product.line]} amountLabel="Selling price" amount={money(product.sell_price)} />
      <Split aside={<>
        {stock && (
          <Panel title="Stock">
            <Sums rows={[{ label: 'On hand', value: Number(stock.on_hand) }, { label: 'Reserved for orders', value: Number(stock.reserved) }, { label: 'Available', value: Number(stock.available), bold: true }]} />
          </Panel>
        )}
        <Panel title="Price history">
          <Table>
            <TableHeader><TableRow><TableHead className="pl-0">From</TableHead><TableHead className="text-right">Cost</TableHead><TableHead className="pr-0 text-right">Selling</TableHead></TableRow></TableHeader>
            <PagedBody>
              {(history ?? []).map((h) => (
                <TableRow key={h.id}>
                  <TableCell className="pl-0">{date(h.effective_from)}</TableCell>
                  <TableCell className="text-right tabular-nums">{money(h.cost_price)}</TableCell>
                  <TableCell className="pr-0 text-right tabular-nums">{money(h.sell_price)}<span className="block text-sm text-muted-foreground">{Number(h.sell_price) > 0 ? `${Math.round((1 - Number(h.cost_price) / Number(h.sell_price)) * 100)}% margin` : '—'}</span></TableCell>
                </TableRow>
              ))}
            </PagedBody>
          </Table>
        </Panel>
      </>}>
        <Panel title="Product details"><ProductForm product={product as Product} canEdit={me.role === 'admin'} lines={[...new Set((lines ?? []).map((l) => l.line))]} /></Panel>
      </Split>
    </div>
  )
}
