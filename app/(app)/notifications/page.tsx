import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { dayLabel } from '@/lib/format'
import { PAGE_SIZE } from '@/lib/paging'
import { PageHeader } from '@/components/page-header'
import { NotificationRow, type Notification } from '@/components/notifications'
import { Pager } from '@/components/pager'
import { TabNav } from '@/components/record'
import { Button } from '@/components/ui/button'
import { markAllRead } from './actions'

export default async function NotificationsPage(props: PageProps<'/notifications'>) {
  await requireRole('admin', 'lead', 'viewer')
  const sp = await props.searchParams
  const tab = sp.tab === 'unread' ? 'unread' : 'all', supabase = await createClient()
  const head = () => supabase.from('notifications').select('id', { count: 'exact', head: true })
  const [{ count: every }, { count: fresh }] = await Promise.all([head(), head().is('read_at', null)])
  const unread = fresh ?? 0, total = tab === 'unread' ? unread : every ?? 0
  const page = Math.min(Math.max(1, Math.floor(Number(sp.page)) || 1), Math.max(1, Math.ceil(total / PAGE_SIZE)))   // a page past the end shows the last one
  let q = supabase.from('notifications').select('id, title, body, link, read_at, created_at').order('created_at', { ascending: false }).order('id').range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1)
  if (tab === 'unread') q = q.is('read_at', null)
  const { data, error } = await q
  if (error) throw new Error(error.message)
  const days: { day: string; rows: Notification[] }[] = []
  for (const n of data) {
    const day = dayLabel(n.created_at)
    if (days.at(-1)?.day === day) days.at(-1)!.rows.push(n)
    else days.push({ day, rows: [n] })
  }

  return (
    <div>
      <PageHeader title="Notifications" description="Payments, orders and requests that need someone. Open one to go to it; it is then marked read.">
        {unread > 0 && <form action={markAllRead}><Button type="submit" variant="outline">Mark all read</Button></form>}
      </PageHeader>
      <TabNav label="Notification lists" current={tab} tabs={[{ key: 'all', label: 'All', href: '/notifications' }, { key: 'unread', label: 'Unread', href: '/notifications?tab=unread', count: unread }]} />
      {!data.length ? <p className="rounded-2xl border bg-card p-8 text-[15px] text-muted-foreground">{tab === 'unread' ? 'You have read everything.' : 'Nothing yet.'}</p> : (
        <div className="overflow-hidden rounded-2xl border bg-card">
          {days.map((d) => (
            <section key={d.day}>
              <h2 className="border-b bg-muted/60 px-4 py-2 font-sans text-sm font-medium text-muted-foreground md:px-6">{d.day}</h2>
              <div className="divide-y border-b">{d.rows.map((n) => <NotificationRow key={n.id} n={n} wide />)}</div>
            </section>
          ))}
          <Pager page={page} total={total} hrefBase={`/notifications?${tab === 'unread' ? 'tab=unread&' : ''}page=`} />
        </div>
      )}
    </div>
  )
}
