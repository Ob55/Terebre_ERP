import { requireRole } from '@/lib/auth'
import { PageHeader } from '@/components/page-header'
import { PatientCards } from './patients'

export const metadata = { title: 'Patients' }

export default async function PatientsPage() {
  await requireRole('admin', 'lead', 'care')
  return (
    <div className="space-y-6">
      <PageHeader title="Patients" description="Open a patient to see their details, call them and write a prescription." />
      <PatientCards />
    </div>
  )
}
