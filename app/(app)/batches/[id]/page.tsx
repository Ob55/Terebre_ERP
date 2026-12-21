import Link from 'next/link'
import { notFound } from 'next/navigation'
import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { date } from '@/lib/format'
import { PageHeader } from '@/components/page-header'
import { StatusBadge } from '@/components/status-badge'
import { batchQrUrl, batchUrl } from '@/lib/qr'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'

export default async function BatchPage(props: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireRole('admin', 'lead', 'viewer')
  const { id } = await props.params
  const supabase = await createClient()
  const [{ data: batch }, { data: qcChecks }] = await Promise.all([
    supabase.from('batches')
      .select('*, products(id, name, sku), suppliers(id, company_name)')
      .eq('id', id).maybeSingle(),
    supabase.from('qc_checks')
      .select('id, created_at, result, failure_reason, checked_by')
      .eq('batch_id', id).order('created_at'),
  ])
  if (!batch) notFound()
  const p = batch.products as unknown as { id: string; name: string; sku: string } | null
  const s = batch.suppliers as unknown as { id: string; company_name: string } | null

  return (
    <div className="max-w-4xl space-y-6">
      <PageHeader title={`Batch ${batch.batch_no}`} description={p?.name ?? ''}>
        <StatusBadge status={batch.status} />
      </PageHeader>

      <div className="grid gap-4 md:grid-cols-3">
        <Card><CardContent className="pt-5 text-sm space-y-1">
          <p className="text-muted-foreground">Product</p>
          {p && <Link href={`/products/${p.id}`} className="font-medium hover:underline">{p.name}</Link>}
          {p && <p className="font-mono text-xs">{p.sku}</p>}
        </CardContent></Card>
        <Card><CardContent className="pt-5 text-sm space-y-1">
          <p className="text-muted-foreground">Dates</p>
          <p>Produced: {date(batch.production_date) || 'Unknown'}</p>
          <p>Expires: {date(batch.expiry_date) || 'Unknown'}</p>
        </CardContent></Card>
        <Card><CardContent className="pt-5 text-sm space-y-1">
          <p className="text-muted-foreground">Stock</p>
          <p>Received: {Number(batch.qty_received)}</p>
          <p className="text-lg font-semibold">Remaining: {Number(batch.qty_remaining)}</p>
          {s && <p>Supplier: <Link href={`/suppliers/${s.id}`} className="hover:underline">{s.company_name}</Link></p>}
          {batch.grn_id && <p>GRN: <Link href={`/grn/${batch.grn_id}`} className="hover:underline">View</Link></p>}
        </CardContent></Card>
      </div>

      {(qcChecks ?? []).length > 0 && (
        <Card>
          <CardHeader><CardTitle>QC Checks</CardTitle></CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead><TableHead>Result</TableHead><TableHead>Notes</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(qcChecks ?? []).map((qc) => (
                  <TableRow key={qc.id}>
                    <TableCell>{date(qc.created_at)}</TableCell>
                    <TableCell><StatusBadge status={qc.result} /></TableCell>
                    <TableCell>{qc.failure_reason ?? ''}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader><CardTitle>Traceability</CardTitle></CardHeader>
        <CardContent className="text-sm space-y-3">
          <div className="flex items-start gap-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={batchQrUrl(batch.batch_no)} alt={`QR code for batch ${batch.batch_no}`} width={120} height={120} className="rounded border" />
            <div className="space-y-2">
              <p>Public batch page: <Link href={`/portal/batch/${encodeURIComponent(batch.batch_no)}`} className="text-primary hover:underline" target="_blank">/portal/batch/{batch.batch_no}</Link></p>
              <p className="text-muted-foreground">Customers can scan the QR code on the product label to view batch details and verify authenticity.</p>
              <a href={batchQrUrl(batch.batch_no, 400)} download={`qr-${batch.batch_no}.png`} className="inline-block text-sm text-primary hover:underline">Download QR (400px)</a>
            </div>
          </div>
        </CardContent>
      </Card>

      {batch.notes && <p className="text-sm"><span className="text-muted-foreground">Notes: </span>{batch.notes}</p>}
    </div>
  )
}
