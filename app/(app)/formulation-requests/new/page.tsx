import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { customerOptions } from '@/lib/data/lookups'
import { FormShell } from '@/components/form-shell'
import { RequestForm } from '../request-form'

export default async function NewFormulationRequestPage(props: { params: Promise<Record<string, string>>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireRole('admin', 'lead')
  const sp = await props.searchParams
  const supabase = await createClient()
  const customers = await customerOptions(supabase)
  return (
    <FormShell title="New formulation request">
      <RequestForm
        customers={customers}
        defaultCustomer={typeof sp.customer === 'string' ? sp.customer : undefined}
      />
    </FormShell>
  )
}
