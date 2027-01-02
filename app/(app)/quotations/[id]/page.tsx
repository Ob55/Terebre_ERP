import Link from 'next/link'
import { notFound } from 'next/navigation'
import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { date, money } from '@/lib/format'
import { QuoteActions } from './quote-actions'
import { Table, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { CustomerPanel, Facts, HistoryLink, Panel, RecordHero, Split, Sums, recordLink } from '@/components/record'
import { PagedBody } from '@/components/pager'
import { displayPhone } from '@/lib/phone'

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

  return (
    <div className="space-y-6">
      <RecordHero back={{ href: '/quotations', label: 'Quotations' }} label={`Quotation ${qt.quote_no}`} title={c.full_name} status={qt.status}
        meta={[c.customer_no, `quoted ${date(qt.quote_date)}`, `valid until ${date(qt.valid_until)}`]} amountLabel="Quoted" amount={money(qt.total)} struck={qt.status === 'cancelled'} />
      <Split aside={<>
        <Panel title={canWrite ? 'Next step' : 'Document'}>
          {canWrite ? <QuoteActions quoteId={qt.id} status={qt.status} sent={qt.status === 'sent'} /> : (
            <p className="flex gap-5"><Link href={`/api/quotations/${qt.id}/pdf`} target="_blank" className={recordLink}>View PDF</Link><Link href={`/api/quotations/${qt.id}/pdf?download`} className={recordLink}>Download PDF</Link></p>
          )}
          {qt.so_id && <p className="mt-4">This quotation became a <Link href={`/sales-orders/${qt.so_id}`} className={recordLink}>sales order</Link>.</p>}
        </Panel>
        <CustomerPanel id={c.id} name={c.full_name} lines={[c.customer_no, displayPhone(c.phone), c.email, c.location]} />
        <HistoryLink table="quotations" id={qt.id} />
      </>}>
        <Panel title="Items">
          <Table>
            <TableHeader><TableRow>
              <TableHead>Item</TableHead><TableHead>Unit</TableHead><TableHead className="text-right">Qty</TableHead><TableHead className="text-right">Unit price</TableHead>
              <TableHead className="text-right">Discount</TableHead><TableHead className="text-right">Amount</TableHead>
            </TableRow></TableHeader>
            <PagedBody>
              {(lines ?? []).map((l) => (
                <TableRow key={l.id}>
                  <TableCell className="whitespace-normal font-medium">{l.custom_mix_id ? <Link href={`/custom-mixes/${l.custom_mix_id}`} className={recordLink}>{l.description}</Link> : l.description}</TableCell>
                  <TableCell>{l.unit}</TableCell>
                  <TableCell className="text-right">{Number(l.qty)}</TableCell>
                  <TableCell className="text-right tabular-nums">{money(l.unit_price)}</TableCell>
                  <TableCell className="text-right tabular-nums">{Number(l.discount) ? money(l.discount) : ''}</TableCell>
                  <TableCell className="text-right tabular-nums">{money(l.line_total)}</TableCell>
                </TableRow>
              ))}
            </PagedBody>
          </Table>
          <Sums rows={[
            Number(qt.discount) > 0 && { label: 'Discount', value: `−${money(qt.discount)}` }, Number(qt.delivery_fee) > 0 && { label: 'Delivery', value: money(qt.delivery_fee) },
            { label: 'Total', value: money(qt.total), bold: true },
          ]} />
        </Panel>
        {(qt.notes || qt.is_manual) && <Panel title="Notes"><Facts items={[['Notes', qt.notes], ['Manual entry', qt.is_manual && qt.manual_reason]]} /></Panel>}
      </Split>
    </div>
  )
}
