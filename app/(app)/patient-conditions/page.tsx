import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { PageHeader } from '@/components/page-header'
import { PatientCards } from './patients'
import { WarningSigns } from './warning-signs'

export const metadata = { title: 'Patients' }

export default async function PatientsPage() {
  await requireRole('admin', 'lead', 'care')
  const { data: rules } = await (await createClient()).from('care_rules').select('warning_signs').eq('id', 1).single()
  return (
    <div className="space-y-6">
      <PageHeader title="Patients" description="Open a patient to see their details, call them and write a prescription." />
      <PatientCards />
      <WarningSigns signs={(rules?.warning_signs ?? []) as string[]} />
    </div>
  )
}
