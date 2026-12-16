import { redirect } from 'next/navigation'
import { getProfile } from '@/lib/auth'
import { navFor } from '@/lib/nav'
import { createClient } from '@/lib/supabase/server'
import { Sidebar } from '@/components/layout/sidebar'
import { Header } from '@/components/layout/header'

export default async function AppLayout({ children }: LayoutProps<'/'>) {
  const profile = await getProfile()
  if (!profile || !profile.active) redirect('/login')
  if (profile.role === 'supplier') redirect('/supplier')

  const supabase = await createClient()
  const { count } = await supabase
    .from('notifications')
    .select('id', { count: 'exact', head: true })
    .is('read_at', null)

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
