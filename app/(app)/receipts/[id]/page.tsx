import Link from 'next/link'
import { notFound } from 'next/navigation'
import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { date, money } from '@/lib/format'
import { PageHeader } from '@/components/page-header'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { ReceiptSendButton } from './receipt-actions'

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
    <div className="max-w-4xl space-y-6">
      <PageHeader title={`Receipt ${receipt.receipt_no}`} description={`${date(receipt.receipt_date)} · ${c.full_name}`} />

      <div className="grid gap-4 md:grid-cols-3">
        <Card><CardContent className="pt-5 text-sm space-y-1">
          <p className="text-muted-foreground">Received from</p>
          <Link href={`/customers/${c.id}`} className="font-medium hover:underline">{c.full_name}</Link>
          <p>{c.customer_no}</p>
        </CardContent></Card>
        <Card><CardContent className="pt-5 text-sm space-y-1">
          <p className="text-muted-foreground">Amount</p>
          <p className="text-xl font-semibold tabular-nums">{money(receipt.total_received)}</p>
          {receipt.method && <p>Method: {receipt.method}</p>}
          {receipt.transaction_ref && <p>Ref: {receipt.transaction_ref}</p>}
        </CardContent></Card>
        <Card><CardContent className="pt-5 text-sm space-y-1">
          <p className="text-muted-foreground">Linked payment</p>
          <Link href={`/payments/${pmt.id}`} className="hover:underline">View payment</Link>
        </CardContent></Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Allocation</CardTitle></CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Invoice</TableHead><TableHead className="text-right">Invoice total</TableHead>
                <TableHead className="text-right">This payment</TableHead><TableHead className="text-right">Balance</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {(lines ?? []).map((l) => (
                <TableRow key={l.id}>
                  <TableCell>
                    <Link href={`/invoices/${l.invoice_id}`} className="hover:underline">{l.invoice_no}</Link>
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{money(l.invoice_total)}</TableCell>
                  <TableCell className="text-right tabular-nums">{money(l.this_payment)}</TableCell>
                  <TableCell className="text-right tabular-nums">{money(l.balance)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {me.role !== 'viewer'
        ? <ReceiptSendButton receiptId={receipt.id} sent={Boolean(receipt.sent_at)} />
        : (
          <div className="flex gap-2">
            <Link href={`/api/receipts/${receipt.id}/pdf`} target="_blank" className="text-sm underline">View PDF</Link>
            <Link href={`/api/receipts/${receipt.id}/pdf?download`} className="text-sm underline">Download PDF</Link>
          </div>
        )}
    </div>
  )
}
