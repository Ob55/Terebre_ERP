import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { poFormOptions } from '@/lib/data/po-form'
import { PageHeader } from '@/components/page-header'
import { PoForm } from '../po-form'

export default async function NewPoPage(props: PageProps<'/purchase-orders/new'>) {
  const me = await requireRole('admin', 'lead')
  const sp = await props.searchParams
  const opts = await poFormOptions(await createClient())
  return (
    <div className="max-w-5xl">
      <PageHeader title="New purchase order" />
      <PoForm {...opts} isAdmin={me.role === 'admin'}
        defaultSupplier={typeof sp.supplier === 'string' ? sp.supplier : undefined}
        defaultProduct={typeof sp.product === 'string' ? sp.product : undefined} />
    </div>
  )
}
