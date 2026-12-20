import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { money } from '@/lib/format'
import { PageHeader } from '@/components/page-header'
import { Card, CardContent } from '@/components/ui/card'
import { ZoneEditor } from './zone-editor'

export default async function DeliveryZonesPage() {
  await requireRole('admin')
  const supabase = await createClient()
  const { data: zones } = await supabase.from('delivery_zones').select('*').order('name')
  return (
    <div className="space-y-6">
      <PageHeader title="Delivery zones" description="Manage delivery zones and fees." />
      <ZoneEditor zones={zones ?? []} />
    </div>
  )
}
