import Link from 'next/link'
import { notFound } from 'next/navigation'
import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { ReceiptSendButton } from './receipt-actions'
import { date, dateTime, money } from '@/lib/format'
import { CustomerPanel, Facts, Panel, RecordHero, Split, recordLink } from '@/components/record'

export default async function ReceiptPage(props: PageProps<'/receipts/[id]'>) {
  const me = await requireRole('admin', 'lead', 'viewer')
  const { id } = await props.params
  const supabase = await createClient()
  const [{ data: receipt }, { data: lines }] = await Promise.all([
    supabase.from('receipts').select('*, customers(id, full_name, customer_no), payments(id)').eq('id', id).maybeSingle(),
    supabase.from('receipt_lines').select('id, invoice_id, invoice_no, invoice_total, this_payment, balance').eq('receipt_id', id).order('created_at'),
  ])
  if (!receipt) notFound()
  const c = receipt.customers as unknown as { id: string; full_name: string; customer_no: string }
  const pmt = receipt.payments as unknown as { id: string }

  return (
    <div className="space-y-6">
      <RecordHero back={{ href: '/receipts', label: 'Receipts' }} label={`Receipt ${receipt.receipt_no}`} title={c.full_name}
        meta={[c.customer_no, date(receipt.receipt_date), receipt.method, receipt.transaction_ref]} amountLabel="Received" amount={money(receipt.total_received)} />
      <Split aside={<>
        <Panel title="Document">
          {me.role !== 'viewer' ? <ReceiptSendButton receiptId={receipt.id} sent={Boolean(receipt.sent_at)} /> : (
            <p className="flex gap-5"><Link href={`/api/receipts/${receipt.id}/pdf`} target="_blank" className={recordLink}>View PDF</Link><Link href={`/api/receipts/${receipt.id}/pdf?download`} className={recordLink}>Download PDF</Link></p>
          )}
        </Panel>
        <CustomerPanel id={c.id} name={c.full_name} lines={[c.customer_no]} />
      </>}>
        <Panel title="What it paid for">
          <Table>
            <TableHeader><TableRow>
              <TableHead>Invoice</TableHead><TableHead className="text-right">Invoice total</TableHead><TableHead className="text-right">This payment</TableHead><TableHead className="text-right">Balance</TableHead>
            </TableRow></TableHeader>
            <TableBody>
              {(lines ?? []).map((l) => (
                <TableRow key={l.id}>
                  <TableCell><Link href={`/invoices/${l.invoice_id}`} className={recordLink}>{l.invoice_no}</Link></TableCell>
                  <TableCell className="text-right tabular-nums">{money(l.invoice_total)}</TableCell>
                  <TableCell className="text-right font-medium tabular-nums">{money(l.this_payment)}</TableCell>
                  <TableCell className="text-right tabular-nums">{money(l.balance)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Panel>
        <Panel title="Receipt details">
          <Facts wide items={[
            ['Receipt date', date(receipt.receipt_date)], ['Method', receipt.method], ['Reference', receipt.transaction_ref], ['Sent', receipt.sent_at ? dateTime(receipt.sent_at) : 'Not yet'],
            ['Payment', <Link key="p" href={`/payments/${pmt.id}`} className={recordLink}>View payment</Link>],
          ]} />
        </Panel>
      </Split>
    </div>
  )
}
