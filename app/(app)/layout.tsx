import { redirect } from 'next/navigation'
import { getProfile } from '@/lib/auth'
import { navFor } from '@/lib/nav'
import { createClient } from '@/lib/supabase/server'
import { Sidebar } from '@/components/layout/sidebar'
import { Header } from '@/components/layout/header'
import { SessionGuard } from '@/components/layout/session-guard'

export default async function AppLayout({ children }: LayoutProps<'/'>) {
  const supabase = await createClient()
  // Profile and unread count in parallel (RLS returns 0 if signed out).
  const [profile, { count }] = await Promise.all([
    getProfile(),
    supabase.from('notifications').select('id', { count: 'exact', head: true }).is('read_at', null),
  ])
  if (!profile || !profile.active) redirect('/login')
  if (profile.role === 'supplier') redirect('/supplier')
  const groups = navFor(profile.role)

  return (
    <div className="flex h-dvh overflow-hidden">
      <SessionGuard />
      <Sidebar groups={groups} />
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <Header profile={profile} unread={count ?? 0} groups={groups} />
        <main className="flex-1 overflow-y-auto px-4 py-5 md:px-8 md:py-7">
          <div className="mx-auto w-full max-w-[1400px]">{children}</div>
        </main>
      </div>
    </div>
  )
}
