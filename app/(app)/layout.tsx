import { redirect } from 'next/navigation'
import { getProfile } from '@/lib/auth'
import { navFor } from '@/lib/nav'
import { createClient } from '@/lib/supabase/server'
import { Sidebar } from '@/components/layout/sidebar'
import { Header } from '@/components/layout/header'

export default async function AppLayout({ children }: LayoutProps<'/'>) {
  const supabase = await createClient()
  // Profile and unread count in parallel (RLS returns 0 if signed out).
  const [profile, { count }] = await Promise.all([
    getProfile(),
    supabase.from('notifications').select('id', { count: 'exact', head: true }).is('read_at', null),
  ])
  if (!profile || !profile.active) redirect('/login')
  if (profile.role === 'supplier') redirect('/supplier')

  return (
    <div className="flex h-screen overflow-hidden">
      <Sidebar groups={navFor(profile.role)} />
      <div className="flex flex-1 flex-col overflow-hidden">
        <Header profile={profile} unread={count ?? 0} />
        <main className="flex-1 overflow-y-auto p-6">{children}</main>
      </div>
    </div>
  )
}
