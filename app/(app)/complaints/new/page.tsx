import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { FormShell } from '@/components/form-shell'
import { ComplaintForm } from '../complaint-form'

export default async function NewComplaintPage() {
  await requireRole('admin', 'lead')
  const supabase = await createClient()
  const { data: customers } = await supabase.from('customers').select('id, full_name, customer_no').order('full_name')
  return (
    <FormShell title="Log complaint" description="Record a customer complaint for tracking and resolution.">
      <ComplaintForm customers={customers ?? []} />
    </FormShell>
  )
}
