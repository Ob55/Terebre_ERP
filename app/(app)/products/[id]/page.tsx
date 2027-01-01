import { notFound } from 'next/navigation'
import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { dateTime, money } from '@/lib/format'
import { PageHeader } from '@/components/page-header'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { ProductForm, type Product } from '../product-form'

export default async function ProductPage(props: PageProps<'/products/[id]'>) {
  const me = await requireRole('admin', 'lead', 'viewer')
  const { id } = await props.params
  const supabase = await createClient()
  const [{ data: product }, { data: history }, { data: stock }, { data: lines }] = await Promise.all([
    supabase.from('products').select('id, name, sku, line, sell_price, cost_price, pack_size, unit, active, type, low_stock_level, description, category, reorder_level, weight_g, shelf_life_days, product_line, sell_online, min_order_qty, member_discount_pct, cleared_for_sale, kebs_permit_ref, image_url').eq('id', id).maybeSingle(),
    supabase.from('product_price_history').select('id, effective_from, cost_price, sell_price').eq('product_id', id).order('effective_from', { ascending: false }),
    supabase.from('v_stock').select('on_hand, reserved, available').eq('product_id', id).maybeSingle(),
    supabase.from('products').select('line'),
  ])
  if (!product) notFound()

  return (
    <div className="max-w-4xl space-y-6">
      <PageHeader title={product.name} description={product.sku} />
      {stock && (
        <div className="grid grid-cols-3 gap-4">
          {[['On hand', stock.on_hand], ['Reserved for orders', stock.reserved], ['Available', stock.available]].map(([k, v]) => (
            <Card key={k}><CardContent className="pt-5"><p className="text-sm text-muted-foreground">{k}</p><p className="text-2xl font-semibold tabular-nums">{Number(v)}</p></CardContent></Card>
          ))}
        </div>
      )}
      <Card><CardContent className="pt-6">
        <ProductForm product={product as Product} canEdit={me.role === 'admin'} lines={[...new Set((lines ?? []).map((l) => l.line))]} />
      </CardContent></Card>
      <Card>
        <CardHeader><CardTitle>Price history</CardTitle></CardHeader>
        <CardContent>
          <Table>
            <TableHeader><TableRow><TableHead>From</TableHead><TableHead className="text-right">Cost</TableHead><TableHead className="text-right">Selling price</TableHead><TableHead className="text-right">Margin</TableHead></TableRow></TableHeader>
            <TableBody>
              {(history ?? []).map((h) => (
                <TableRow key={h.id}>
                  <TableCell>{dateTime(h.effective_from)}</TableCell>
                  <TableCell className="text-right tabular-nums">{money(h.cost_price)}</TableCell>
                  <TableCell className="text-right tabular-nums">{money(h.sell_price)}</TableCell>
                  <TableCell className="text-right tabular-nums">
                    {Number(h.sell_price) > 0 ? `${Math.round((1 - Number(h.cost_price) / Number(h.sell_price)) * 100)}%` : '—'}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  )
}
