import Link from 'next/link'
import { notFound } from 'next/navigation'
import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { customerOptions } from '@/lib/data/lookups'
import { date, money } from '@/lib/format'
import { PageHeader } from '@/components/page-header'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { MixForm, type Mix } from '../mix-form'

export default async function MixPage(props: PageProps<'/custom-mixes/[id]'>) {
  const me = await requireRole('admin', 'lead', 'viewer')
  const { id } = await props.params
  const supabase = await createClient()
  const [{ data: mix }, { data: orders }] = await Promise.all([
    supabase.from('custom_mixes').select('*').eq('id', id).maybeSingle(),
    supabase.from('so_lines').select('qty, unit_price, sales_orders(id, so_no, txn_date, customers(full_name))').eq('custom_mix_id', id),
  ])
  if (!mix) notFound()
  const customers = await customerOptions(supabase, mix.customer_id)

  return (
    <div className="max-w-3xl space-y-6">
      <PageHeader title={mix.name} description={`Formulated by ${mix.formulator}`} />
      <Card><CardContent className="pt-6"><MixForm mix={mix as Mix} customers={customers} canEdit={me.role !== 'viewer'} /></CardContent></Card>
      <Card>
        <CardHeader><CardTitle>Orders for this mix</CardTitle></CardHeader>
        <CardContent>
          {(orders ?? []).length === 0 ? <p className="text-sm text-muted-foreground">Not ordered yet.</p> : (
            <Table>
              <TableHeader><TableRow><TableHead>Order</TableHead><TableHead>Customer</TableHead><TableHead>Date</TableHead><TableHead className="text-right">Qty</TableHead><TableHead className="text-right">Price</TableHead></TableRow></TableHeader>
              <TableBody>
                {(orders ?? []).map((o, i) => {
                  const so = o.sales_orders as unknown as { id: string; so_no: string; txn_date: string; customers: { full_name: string } }
                  return (
                    <TableRow key={i}>
                      <TableCell><Link href={`/sales-orders/${so.id}`} className="hover:underline">{so.so_no}</Link></TableCell>
                      <TableCell>{so.customers.full_name}</TableCell>
                      <TableCell>{date(so.txn_date)}</TableCell>
                      <TableCell className="text-right">{Number(o.qty)}</TableCell>
                      <TableCell className="text-right tabular-nums">{money(o.unit_price)}</TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
