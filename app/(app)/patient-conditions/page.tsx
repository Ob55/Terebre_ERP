import { Phone } from 'lucide-react'
import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { age, dateTime } from '@/lib/format'
import { displayPhone } from '@/lib/phone'
import { GENDER_LABEL } from '@/lib/patient'
import { PageHeader } from '@/components/page-header'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { MarkCalledButton } from './mark-called'

export const metadata = { title: 'Patient conditions' }

const FIELDS = 'id, created_at, condition, status, called_at, customers(full_name, phone, date_of_birth, gender, location), profiles(full_name)'
type Row = {
  id: string; created_at: string; condition: string; status: string; called_at: string | null
  customers: { full_name: string; phone: string; date_of_birth: string | null; gender: string | null; location: string | null }
  profiles: { full_name: string } | null
}

function Patient({ row }: { row: Row }) {
  const c = row.customers
  const years = age(c.date_of_birth)
  const about = [years === null ? null : `${years} years`, c.gender && GENDER_LABEL[c.gender], c.location].filter(Boolean).join(' · ')
  return (
    <li className="flex flex-col gap-4 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-start sm:justify-between">
      <div className="min-w-0 space-y-2">
        <div>
          <p className="font-medium">{c.full_name}</p>
          {about && <p className="text-sm text-muted-foreground">{about}</p>}
        </div>
        <p className="whitespace-pre-wrap break-words text-sm">{row.condition}</p>
        <p className="text-xs text-muted-foreground">
          Sent {dateTime(row.created_at)}
          {row.called_at && <> · Called {dateTime(row.called_at)}{row.profiles?.full_name && ` by ${row.profiles.full_name}`}</>}
        </p>
      </div>
      <div className="flex shrink-0 flex-wrap items-start gap-3 sm:flex-col sm:items-end">
        <a href={`tel:+${c.phone}`} className="inline-flex h-8 items-center gap-1.5 whitespace-nowrap text-sm font-semibold text-[#3F7A22] underline-offset-4 hover:underline">
          <Phone className="size-4" /> {displayPhone(c.phone)}
        </a>
        {row.status === 'waiting' && <MarkCalledButton id={row.id} />}
      </div>
    </li>
  )
}

export default async function PatientConditionsPage() {
  await requireRole('admin', 'lead', 'care')
  const supabase = await createClient()
  const [waiting, called] = await Promise.all([
    supabase.from('patient_conditions').select(FIELDS, { count: 'exact' }).eq('status', 'waiting').order('created_at').limit(100),
    supabase.from('patient_conditions').select(FIELDS).eq('status', 'called').order('called_at', { ascending: false }).limit(50),
  ])
  if (waiting.error || called.error) throw new Error('Could not load patient conditions.')
  const waitingRows = waiting.data as unknown as Row[], calledRows = called.data as unknown as Row[]

  return (
    <div className="space-y-6">
      <PageHeader title="Patient conditions" description="What patients told us. Call them, then mark them as called." />
      <Card>
        <CardHeader><CardTitle>Waiting for a call ({waiting.count ?? 0})</CardTitle></CardHeader>
        <CardContent>
          {waitingRows.length === 0 ? <p className="text-sm text-muted-foreground">No patients waiting.</p>
            : <ul className="divide-y">{waitingRows.map((r) => <Patient key={r.id} row={r} />)}</ul>}
        </CardContent>
      </Card>
      {calledRows.length > 0 && (
        <Card>
          <CardHeader><CardTitle>Called recently</CardTitle></CardHeader>
          <CardContent><ul className="divide-y">{calledRows.map((r) => <Patient key={r.id} row={r} />)}</ul></CardContent>
        </Card>
      )}
    </div>
  )
}
