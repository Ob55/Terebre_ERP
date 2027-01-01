import { PortalHead } from '@/components/portal'
import { createClient } from '@/lib/supabase/server'
import { notFound } from 'next/navigation'
import { date } from '@/lib/format'

export default async function PublicBatchPage({ params }: { params: Promise<{ batchNo: string }> }) {
  const { batchNo } = await params
  const supabase = await createClient()

  const { data: batch } = await supabase.from('batches')
    .select('*, products(name, sku, line)')
    .eq('batch_no', decodeURIComponent(batchNo))
    .maybeSingle()

  if (!batch) notFound()

  const product = batch.products as unknown as { name: string; sku: string; line: string } | null
  const isRecalled = batch.status === 'recalled'

  return (
    <div>
      <div>
        <PortalHead title="Product traceability">Terebra Botanicals</PortalHead>

        {isRecalled && (
          <div className="mb-6 rounded-xl border-2 border-red-300 bg-red-50 p-4">
            <p className="text-red-800 font-semibold">This batch has been recalled.</p>
            <p className="text-red-700 text-base mt-1">Please do not use this product. Contact Terebra for a replacement.</p>
          </div>
        )}

        <div className="grid gap-6 rounded-2xl border bg-card p-5 text-base sm:grid-cols-2 md:p-7 xl:grid-cols-3">
          <div>
            <p className="text-sm text-muted-foreground">Batch Number</p>
            <p className="text-lg font-semibold font-mono">{batch.batch_no}</p>
          </div>

          {product && (
            <div>
              <p className="text-sm text-muted-foreground">Product</p>
              <p className="font-medium">{product.name}</p>
              <p className="text-sm text-muted-foreground">{product.sku}</p>
            </div>
          )}

          {batch.manufactured_at && (
            <div>
              <p className="text-sm text-muted-foreground">Manufactured</p>
              <p className="font-medium">{date(batch.manufactured_at)}</p>
            </div>
          )}

          {batch.expires_on && (
            <div>
              <p className="text-sm text-muted-foreground">Best Before</p>
              <p className="font-medium">{date(batch.expires_on)}</p>
            </div>
          )}

          {batch.qty && (
            <div>
              <p className="text-sm text-muted-foreground">Batch Size</p>
              <p className="font-medium">{batch.qty} units</p>
            </div>
          )}

          <div>
            <p className="text-sm text-muted-foreground">Status</p>
            <p className={`font-medium ${isRecalled ? 'text-red-600' : batch.status === 'released' ? 'text-green-600' : 'text-amber-600'}`}>
              {String(batch.status).replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase())}
            </p>
          </div>

          {batch.qc_result && (
            <div>
              <p className="text-sm text-muted-foreground">Quality Control</p>
              <p className="font-medium capitalize">{batch.qc_result}</p>
            </div>
          )}
        </div>

        <div className="mt-6">
          <p className="text-sm text-muted-foreground">Scan the QR code on your Terebra product to verify authenticity.</p>
          <p className="text-sm text-muted-foreground mt-1">Terebra Agri Services Ltd &middot; Nairobi, Kenya</p>
        </div>
      </div>
    </div>
  )
}
