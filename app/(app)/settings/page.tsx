import Link from 'next/link'
import { buttonVariants } from '@/components/ui/button'
import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { PageHeader } from '@/components/page-header'
import { shopTestCode } from '@/lib/links'
import { origins } from '@/lib/shop/http'
import { SettingsForm, type DocKind, type Settings } from './settings-form'

export default async function SettingsPage() {
  await requireRole('admin')
  const supabase = await createClient()
  const year = Number(new Intl.DateTimeFormat('en', { year: 'numeric', timeZone: 'Africa/Nairobi' }).format(new Date()))
  const [{ data: settings }, { data: suppliers }, { data: kinds }, { data: seqs }] = await Promise.all([
    supabase.from('settings').select('*').eq('id', 1).single(),
    supabase.from('suppliers').select('id, name').eq('active', true).order('name'),
    supabase.from('doc_kinds').select('kind, prefix, per_year, pad').order('kind'),
    supabase.from('doc_sequences').select('kind, year, last_no'),
  ])
  const docKinds: DocKind[] = (kinds ?? []).map((k) => ({
    ...k,
    last_no: seqs?.find((s) => s.kind === k.kind && s.year === (k.per_year ? year : 0))?.last_no ?? 0,
  }))

  return (
    <div className="max-w-4xl">
      <PageHeader title="Settings">
        <Link href="/settings/import" className={buttonVariants({ variant: 'outline' })}>Import opening balances</Link>
        <Link href="/settings/mpesa" className={buttonVariants({ variant: 'outline' })}>M-Pesa setup</Link>
      </PageHeader>
      <SettingsForm settings={settings as Settings} suppliers={suppliers ?? []} kinds={docKinds} shopTestUrl={`${origins()[0]}/shop?test=${shopTestCode()}`} />
    </div>
  )
}
