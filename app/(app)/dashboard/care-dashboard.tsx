import { PatientCards } from '../patient-conditions/patients'

export function CareDashboard({ name }: { name: string }) {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Welcome, {name}</h1>
        <p className="mt-1 text-sm text-muted-foreground">These patients are waiting to hear from you.</p>
      </div>
      <PatientCards recent={false} />
    </div>
  )
}
