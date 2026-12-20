import { notFound } from 'next/navigation'
import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { PageHeader } from '@/components/page-header'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { StatusBadge } from '@/components/status-badge'
import { OfferForm } from '../offer-form'

export default async function OfferPage(props: { params: Promise<{ id: string }> }) {
  const me = await requireRole('admin', 'lead', 'viewer')
  const { id } = await props.params
  const supabase = await createClient()
  const { data: offer } = await supabase.from('offers').select('*').eq('id', id).maybeSingle()
  if (!offer) notFound()
  const canWrite = me.role !== 'viewer'
  return (
    <div className="space-y-6">
      <PageHeader title={`Offer: ${offer.code}`} description={offer.name}>
        <StatusBadge status={offer.active ? 'active' : 'inactive'} />
      </PageHeader>
      <div className="grid gap-4 sm:grid-cols-3">
        {[
          ['Discount', offer.type === 'percent' ? `${offer.value}%` : `Ksh ${offer.value}`],
          ['Times used', String(offer.used_count)],
          ['Audience', offer.audience],
        ].map(([k, v]) => (
          <Card key={k}><CardContent className="pt-6"><p className="text-sm text-muted-foreground">{k}</p><p className="text-2xl font-semibold">{v}</p></CardContent></Card>
        ))}
      </div>
      <Card>
        <CardHeader><CardTitle>Details</CardTitle></CardHeader>
        <CardContent><OfferForm offer={offer} readOnly={!canWrite} /></CardContent>
      </Card>
    </div>
  )
}
