import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { poFormOptions } from '@/lib/data/po-form'
import { FormShell } from '@/components/form-shell'
import { PoForm } from '../po-form'

export default async function NewPoPage(props: PageProps<'/purchase-orders/new'>) {
  const me = await requireRole('admin', 'lead')
  const sp = await props.searchParams
  const opts = await poFormOptions(await createClient())
  return (
    <FormShell title="New purchase order" card={false} className="max-w-5xl">
      <PoForm {...opts} isAdmin={me.role === 'admin'}
        defaultSupplier={typeof sp.supplier === 'string' ? sp.supplier : undefined}
        defaultProduct={typeof sp.product === 'string' ? sp.product : undefined} />
    </FormShell>
  )
}
