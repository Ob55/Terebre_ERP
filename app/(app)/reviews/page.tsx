import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { dateTime } from '@/lib/format'
import { PageHeader } from '@/components/page-header'
import { DataTable, type Row } from '@/components/data-table'

export const metadata = { title: 'Reviews' }

export default async function ReviewsPage() {
  await requireRole('admin', 'lead', 'viewer')
  const supabase = await createClient()
  const { data: reviews } = await supabase
    .from('reviews')
    .select('id, rating, title, content, status, verified_purchase, display_on_portal, created_at, customers(full_name), products(name)')
    .order('created_at', { ascending: false })

  const rows: Row[] = (reviews ?? []).map((r) => {
    const customer = (r.customers as unknown as { full_name: string } | null)?.full_name
    const product = (r.products as unknown as { name: string } | null)?.name
    return {
      id: r.id,
      customer: customer ?? '',
      product: product ?? '',
      rating: r.rating,
      title: r.title ?? '',
      verified: r.verified_purchase ? 'Yes' : 'No',
      portal: r.display_on_portal ? 'Visible' : 'Hidden',
      status: r.status,
      date: r.created_at,
    }
  })

  return (
    <div>
      <PageHeader title="Reviews" description="Customer product reviews and moderation." />
      <DataTable filename="reviews" searchPlaceholder="Search customer or product" rows={rows} columns={[
        { key: 'customer', header: 'Customer' },
        { key: 'product', header: 'Product' },
        { key: 'rating', header: 'Rating' },
        { key: 'title', header: 'Title' },
        { key: 'verified', header: 'Verified' },
        { key: 'status', header: 'Status', kind: 'status' },
        { key: 'portal', header: 'Portal' },
        { key: 'date', header: 'Date', kind: 'date' },
      ]} />
    </div>
  )
}
