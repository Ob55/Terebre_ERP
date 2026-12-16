import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { customerOptions } from '@/lib/data/lookups'
import { PageHeader } from '@/components/page-header'
import { Card, CardContent } from '@/components/ui/card'
import { MixForm } from '../mix-form'

export default async function NewMixPage(props: PageProps<'/custom-mixes/new'>) {
  await requireRole('admin', 'lead')
  const sp = await props.searchParams
  const customers = await customerOptions(await createClient())
  return (
    <div className="max-w-3xl">
      <PageHeader title="New custom mix" />
      <Card><CardContent className="pt-6">
        <MixForm canEdit customers={customers} defaultCustomer={typeof sp.customer === 'string' ? sp.customer : undefined} />
      </CardContent></Card>
    </div>
  )
}
