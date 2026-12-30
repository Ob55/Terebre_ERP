import { date } from '@/lib/format'

export function CallStatus({ status, calledAt }: { status: string; calledAt: string | null }) {
  const called = status === 'called'
  return (
    <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${called ? 'bg-green-50 text-green-800' : 'bg-amber-50 text-amber-800'}`}>
      {called ? `Doctor called on ${date(calledAt)}` : 'Waiting for the doctor’s call'}
    </span>
  )
}
