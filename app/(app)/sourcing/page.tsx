import Link from 'next/link'
import { Plus } from 'lucide-react'
import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { PageHeader } from '@/components/page-header'
import { DataTable, type Row } from '@/components/data-table'
import { buttonVariants } from '@/components/ui/button'

export const metadata = { title: 'Sourcing — Herb Lots' }

export default async function SourcingPage() {
  const me = await requireRole('admin', 'lead', 'viewer')
  const supabase = await createClient()
  const { data: lots } = await supabase
    .from('herb_lots')
    .select('id, lot_no, herb_name, farm_name, farm_location, harvest_date, qty_kg, organic_certified, suppliers(name)')
    .order('harvest_date', { ascending: false })

  const rows: Row[] = (lots ?? []).map((l) => {
    const supplier = (l.suppliers as unknown as { name: string } | null)?.name
    return {
      id: l.id, _href: `/sourcing/${l.id}`,
      lot_no: l.lot_no, herb: l.herb_name,
      farm: l.farm_name ?? '', location: l.farm_location ?? '',
      harvest: l.harvest_date ?? '', qty: l.qty_kg ? `${l.qty_kg} kg` : '-',
      supplier: supplier ?? '',
      organic: l.organic_certified ? 'Certified' : '-',
    }
  })

  return (
    <div>
      <PageHeader title="Sourcing — Herb Lots" description="Farm-to-cup traceability for every herb.">
        {me.role !== 'viewer' && <Link href="/sourcing/new" className={buttonVariants()}><Plus /> New lot</Link>}
      </PageHeader>
      <DataTable filename="herb-lots" searchPlaceholder="Search lot, herb or farm name" rows={rows} columns={[
        { key: 'lot_no', header: 'Lot No.' },
        { key: 'herb', header: 'Herb' },
        { key: 'farm', header: 'Farm' },
        { key: 'location', header: 'Location' },
        { key: 'harvest', header: 'Harvest Date', kind: 'date' },
        { key: 'qty', header: 'Qty' },
        { key: 'supplier', header: 'Supplier' },
        { key: 'organic', header: 'Organic' },
      ]} />
    </div>
  )
}
