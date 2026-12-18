import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { customerOptions } from '@/lib/data/lookups'
import { FormShell } from '@/components/form-shell'
import { MixForm } from '../mix-form'

export default async function NewMixPage(props: PageProps<'/custom-mixes/new'>) {
  await requireRole('admin', 'lead')
  const sp = await props.searchParams
  const customers = await customerOptions(await createClient())
  return (
    <FormShell title="New custom mix">
      <MixForm canEdit customers={customers} defaultCustomer={typeof sp.customer === 'string' ? sp.customer : undefined} />
    </FormShell>
  )
}
