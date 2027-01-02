import Link from 'next/link'
import { notFound } from 'next/navigation'
import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { date } from '@/lib/format'
import { StatusBadge } from '@/components/status-badge'
import { batchQrUrl } from '@/lib/qr'
import { Table, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Facts, Panel, RecordHero, Split, recordLink } from '@/components/record'
import { PagedBody } from '@/components/pager'

export default async function BatchPage(props: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireRole('admin', 'lead', 'viewer')
  const { id } = await props.params
  const supabase = await createClient()
  const [{ data: batch }, { data: qcChecks }] = await Promise.all([
    supabase.from('batches')
      .select('*, products(id, name, sku), suppliers(id, company_name:name)')
      .eq('id', id).maybeSingle(),
    supabase.from('qc_checks')
      .select('id, created_at, result, failure_reason, checked_by')
      .eq('batch_id', id).order('created_at'),
  ])
  if (!batch) notFound()
  const p = batch.products as unknown as { id: string; name: string; sku: string } | null
  const s = batch.suppliers as unknown as { id: string; company_name: string } | null

  return (
    <div className="space-y-6">
      <RecordHero back={{ href: '/batches', label: 'Batches' }} label={`Batch ${batch.batch_no}`} title={p?.name ?? batch.batch_no} status={batch.status}
        meta={[p?.sku, batch.expiry_date && `expires ${date(batch.expiry_date)}`]} amountLabel={`Left of ${Number(batch.qty_received)}`} amount={Number(batch.qty_remaining).toLocaleString('en-KE')} />
      <Split aside={
        <Panel title="Traceability">
          <div className="space-y-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={batchQrUrl(batch.batch_no)} alt={`QR code for batch ${batch.batch_no}`} width={160} height={160} className="rounded-xl border" />
            <p className="text-muted-foreground">Customers scan this code on the product label to see the batch and check it is genuine.</p>
            <p><Link href={`/portal/batch/${encodeURIComponent(batch.batch_no)}`} className={`${recordLink} break-words`} target="_blank">Open the public batch page</Link></p>
            <p><a href={batchQrUrl(batch.batch_no, 400)} download={`qr-${batch.batch_no}.png`} className={recordLink}>Download QR (400px)</a></p>
          </div>
        </Panel>
      }>
        <Panel title="Batch details">
          <Facts wide items={[
            ['Product', p && <Link href={`/products/${p.id}`} className={recordLink}>{p.name}</Link>], ['SKU', p && <span className="font-mono">{p.sku}</span>],
            ['Produced', date(batch.production_date) || 'Unknown'], ['Expires', date(batch.expiry_date) || 'Unknown'],
            ['Received', Number(batch.qty_received)], ['Remaining', Number(batch.qty_remaining)],
            ['Supplier', s && <Link href={`/suppliers/${s.id}`} className={recordLink}>{s.company_name}</Link>], ['Goods received note', batch.grn_id && <Link href={`/grn/${batch.grn_id}`} className={recordLink}>View</Link>],
            ['Notes', batch.notes],
          ]} />
        </Panel>
        <Panel title="QC checks">
          {(qcChecks ?? []).length === 0 ? <p className="text-muted-foreground">No checks recorded yet.</p> : (
            <Table>
              <TableHeader><TableRow><TableHead>Date</TableHead><TableHead>Result</TableHead><TableHead>Notes</TableHead></TableRow></TableHeader>
              <PagedBody>
                {(qcChecks ?? []).map((qc) => (
                  <TableRow key={qc.id}><TableCell>{date(qc.created_at)}</TableCell><TableCell><StatusBadge status={qc.result} /></TableCell><TableCell className="whitespace-normal">{qc.failure_reason ?? ''}</TableCell></TableRow>
                ))}
              </PagedBody>
            </Table>
          )}
        </Panel>
      </Split>
    </div>
  )
}
