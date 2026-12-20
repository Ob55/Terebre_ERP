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
    <div className="min-h-screen bg-gradient-to-b from-green-50 to-white">
      <div className="mx-auto max-w-lg px-4 py-12">
        <div className="text-center mb-8">
          <h1 className="text-2xl font-bold text-gray-900">Terebra Botanicals</h1>
          <p className="text-sm text-gray-500 mt-1">Product Traceability</p>
        </div>

        {isRecalled && (
          <div className="mb-6 rounded-xl border-2 border-red-300 bg-red-50 p-4">
            <p className="text-red-800 font-semibold text-center">This batch has been recalled.</p>
            <p className="text-red-600 text-sm text-center mt-1">Please do not use this product. Contact Terebra for a replacement.</p>
          </div>
        )}

        <div className="rounded-2xl border bg-white p-6 shadow-sm space-y-4">
          <div>
            <p className="text-sm text-gray-500">Batch Number</p>
            <p className="text-lg font-semibold font-mono">{batch.batch_no}</p>
          </div>

          {product && (
            <div>
              <p className="text-sm text-gray-500">Product</p>
              <p className="font-medium">{product.name}</p>
              <p className="text-sm text-gray-500">{product.sku}</p>
            </div>
          )}

          {batch.manufactured_at && (
            <div>
              <p className="text-sm text-gray-500">Manufactured</p>
              <p className="font-medium">{date(batch.manufactured_at)}</p>
            </div>
          )}

          {batch.expires_on && (
            <div>
              <p className="text-sm text-gray-500">Best Before</p>
              <p className="font-medium">{date(batch.expires_on)}</p>
            </div>
          )}

          {batch.qty && (
            <div>
              <p className="text-sm text-gray-500">Batch Size</p>
              <p className="font-medium">{batch.qty} units</p>
            </div>
          )}

          <div>
            <p className="text-sm text-gray-500">Status</p>
            <p className={`font-medium ${isRecalled ? 'text-red-600' : batch.status === 'released' ? 'text-green-600' : 'text-amber-600'}`}>
              {String(batch.status).replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase())}
            </p>
          </div>

          {batch.qc_result && (
            <div>
              <p className="text-sm text-gray-500">Quality Control</p>
              <p className="font-medium capitalize">{batch.qc_result}</p>
            </div>
          )}
        </div>

        <div className="mt-8 text-center">
          <p className="text-xs text-gray-400">Scan the QR code on your Terebra product to verify authenticity.</p>
          <p className="text-xs text-gray-400 mt-1">Terebra Agri Services Ltd &middot; Nairobi, Kenya</p>
        </div>
      </div>
    </div>
  )
}
