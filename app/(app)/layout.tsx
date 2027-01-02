import { redirect } from 'next/navigation'
import { getProfile } from '@/lib/auth'
import { navFor } from '@/lib/nav'
import { createClient } from '@/lib/supabase/server'
import { Sidebar } from '@/components/layout/sidebar'
import { Header } from '@/components/layout/header'
import { SessionGuard } from '@/components/layout/session-guard'

export default async function AppLayout({ children, modal }: LayoutProps<'/'>) {
  const supabase = await createClient()
  // Profile and notifications in parallel (RLS returns 0 if signed out).
  const [profile, { count }, { data: latest }] = await Promise.all([
    getProfile(),
    supabase.from('notifications').select('id', { count: 'exact', head: true }).is('read_at', null),
    supabase.from('notifications').select('id, title, body, link, read_at, created_at').order('created_at', { ascending: false }).limit(8),
  ])
  if (!profile || !profile.active) redirect('/login')
  if (profile.role === 'supplier') redirect('/supplier')
  const groups = navFor(profile.role)

  return (
    <div className="flex h-dvh gap-5 overflow-hidden md:p-5">
      <SessionGuard />
      <Sidebar groups={groups} />
      <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-2">
        <Header profile={profile} unread={count ?? 0} latest={latest ?? []} groups={groups} />
        <main className="flex-1 overflow-y-auto px-4 pb-6 pt-2 md:-mx-5 md:px-5 md:pb-8 md:pt-4">{children}</main>
      </div>
      {modal}
    </div>
  )
}
