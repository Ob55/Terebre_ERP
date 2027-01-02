import Link from 'next/link'
import { notFound } from 'next/navigation'
import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { customerOptions } from '@/lib/data/lookups'
import { date, money } from '@/lib/format'
import { MixForm, type Mix } from '../mix-form'
import { Table, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Panel, RecordHero, recordLink } from '@/components/record'
import { PagedBody } from '@/components/pager'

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

  const made = (orders ?? []).reduce((s, o) => s + Number(o.qty), 0)

  return (
    <div className="space-y-6">
      <RecordHero back={{ href: '/custom-mixes', label: 'Custom mixes' }} label="Custom mix" title={mix.name} meta={[`Formulated by ${mix.formulator}`]} amountLabel="Units ordered" amount={made.toLocaleString('en-KE')} />
      <Panel title="Recipe and price"><MixForm mix={mix as Mix} customers={customers} canEdit={me.role !== 'viewer'} /></Panel>
      <Panel title="Orders for this mix">
        {(orders ?? []).length === 0 ? <p className="text-muted-foreground">Not ordered yet.</p> : (
          <Table>
            <TableHeader><TableRow><TableHead>Order</TableHead><TableHead>Customer</TableHead><TableHead>Date</TableHead><TableHead className="text-right">Qty</TableHead><TableHead className="text-right">Price</TableHead></TableRow></TableHeader>
            <PagedBody>
              {(orders ?? []).map((o, i) => {
                const so = o.sales_orders as unknown as { id: string; so_no: string; txn_date: string; customers: { full_name: string } }
                return (
                  <TableRow key={i}>
                    <TableCell><Link href={`/sales-orders/${so.id}`} className={recordLink}>{so.so_no}</Link></TableCell>
                    <TableCell>{so.customers.full_name}</TableCell>
                    <TableCell>{date(so.txn_date)}</TableCell>
                    <TableCell className="text-right">{Number(o.qty)}</TableCell>
                    <TableCell className="text-right tabular-nums">{money(o.unit_price)}</TableCell>
                  </TableRow>
                )
              })}
            </PagedBody>
          </Table>
        )}
      </Panel>
    </div>
  )
}
