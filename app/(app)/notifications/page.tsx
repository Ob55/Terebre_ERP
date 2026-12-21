import Link from 'next/link'
import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { dateTime } from '@/lib/format'
import { PageHeader } from '@/components/page-header'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { markAllRead } from './actions'

export default async function NotificationsPage() {
  await requireRole('admin', 'lead', 'viewer')
  const supabase = await createClient()
  const { data } = await supabase.from('notifications').select('id, title, body, link, read_at, created_at').order('created_at', { ascending: false }).limit(100)
  const unread = (data ?? []).some((n) => !n.read_at)

  return (
    <div className="max-w-3xl">
      <PageHeader title="Notifications">
        {unread && <form action={markAllRead}><Button type="submit" variant="outline">Mark all read</Button></form>}
      </PageHeader>
      <Card>
        <CardContent className="divide-y p-0">
          {(data ?? []).length === 0 && <p className="p-6 text-sm text-muted-foreground">Nothing yet.</p>}
          {(data ?? []).map((n) => (
            <div key={n.id} className={`flex gap-3 p-4 ${n.read_at ? '' : 'bg-accent/50'}`}>
              {!n.read_at && <span className="mt-1.5 size-2 shrink-0 rounded-full bg-primary" aria-label="Unread" />}
              <div className="min-w-0 flex-1">
                {n.link ? <Link href={`/notifications/${n.id}`} prefetch={false} className="font-medium hover:underline">{n.title}</Link> : <p className="font-medium">{n.title}</p>}
                {n.body && <p className="text-sm text-muted-foreground">{n.body}</p>}
              </div>
              <span className="shrink-0 text-xs text-muted-foreground">{dateTime(n.created_at)}</span>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  )
}
