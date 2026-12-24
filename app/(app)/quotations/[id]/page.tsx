import Link from 'next/link'
import { notFound } from 'next/navigation'
import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { date, money } from '@/lib/format'
import { PageHeader } from '@/components/page-header'
import { StatusBadge } from '@/components/status-badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { QuoteActions } from './quote-actions'

export default async function QuotationPage(props: PageProps<'/quotations/[id]'>) {
  const me = await requireRole('admin', 'lead', 'viewer')
  const { id } = await props.params
  const supabase = await createClient()
  const [{ data: qt }, { data: lines }] = await Promise.all([
    supabase.from('quotations').select('*, customers(id, full_name, customer_no, phone, email, location)').eq('id', id).maybeSingle(),
    supabase.from('quote_lines').select('id, description, unit, qty, unit_price, discount, line_total, custom_mix_id').eq('quote_id', id).order('line_no').order('created_at'),
  ])
  if (!qt) notFound()
  const c = qt.customers as unknown as { id: string; full_name: string; customer_no: string; phone: string; email: string | null; location: string | null }
  const canWrite = me.role !== 'viewer'
  const isActive = qt.status === 'draft' || qt.status === 'sent'

  return (
    <div className="max-w-5xl space-y-6">
      <PageHeader title={`Quotation ${qt.quote_no}`} description={`${date(qt.quote_date)} · ${c.full_name} (${c.customer_no})`}>
        <StatusBadge status={qt.status} />
      </PageHeader>

      <div className="grid gap-4 md:grid-cols-3">
        <Card><CardContent className="pt-5 text-sm space-y-1">
          <p className="text-muted-foreground">Customer</p>
          <Link href={`/customers/${c.id}`} className="font-medium hover:underline">{c.full_name}</Link>
          <p>{c.customer_no}</p>
          {c.phone && <p>{c.phone}</p>}
          {c.email && <p>{c.email}</p>}
        </CardContent></Card>
        <Card><CardContent className="pt-5 text-sm space-y-1">
          <p className="text-muted-foreground">Details</p>
          <p>Quoted: {date(qt.quote_date)}</p>
          <p>Valid until: {date(qt.valid_until)}</p>
          {qt.so_id && <p>Sales order: <Link href={`/sales-orders/${qt.so_id}`} className="font-medium hover:underline">View</Link></p>}
        </CardContent></Card>
        <Card><CardContent className="pt-5 text-sm space-y-1">
          <p className="text-muted-foreground">Amount</p>
          <p className="text-xl font-semibold tabular-nums">{money(qt.total)}</p>
          {Number(qt.discount) > 0 && <p>Discount: {money(qt.discount)}</p>}
          {Number(qt.delivery_fee) > 0 && <p>Delivery: {money(qt.delivery_fee)}</p>}
        </CardContent></Card>
      </div>

      {canWrite && <QuoteActions quoteId={qt.id} status={qt.status} sent={qt.status === 'sent'} />}

      <Card>
        <CardHeader><CardTitle>Lines</CardTitle></CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Item</TableHead><TableHead>Unit</TableHead>
                <TableHead className="text-right">Qty</TableHead><TableHead className="text-right">Unit price</TableHead>
                <TableHead className="text-right">Discount</TableHead><TableHead className="text-right">Amount</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {(lines ?? []).map((l) => (
                <TableRow key={l.id}>
                  <TableCell>
                    {l.custom_mix_id ? <Link href={`/custom-mixes/${l.custom_mix_id}`} className="hover:underline">{l.description}</Link> : l.description}
                  </TableCell>
                  <TableCell>{l.unit}</TableCell>
                  <TableCell className="text-right">{Number(l.qty)}</TableCell>
                  <TableCell className="text-right tabular-nums">{money(l.unit_price)}</TableCell>
                  <TableCell className="text-right tabular-nums">{Number(l.discount) ? money(l.discount) : ''}</TableCell>
                  <TableCell className="text-right tabular-nums">{money(l.line_total)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          {qt.notes && <p className="mt-4 text-sm"><span className="text-muted-foreground">Notes: </span>{qt.notes}</p>}
          {qt.is_manual && <p className="mt-2 text-xs text-muted-foreground">Manual entry: {qt.manual_reason}</p>}
        </CardContent>
      </Card>

      {!canWrite && (
        <div className="flex gap-2">
          <Link href={`/api/quotations/${qt.id}/pdf`} target="_blank" className="text-sm underline">View PDF</Link>
          <Link href={`/api/quotations/${qt.id}/pdf?download`} className="text-sm underline">Download PDF</Link>
        </div>
      )}
    </div>
  )
}
