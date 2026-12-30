import { redirect } from 'next/navigation'
import { getProfile } from '@/lib/auth'
import { navFor } from '@/lib/nav'
import { Sidebar } from '@/components/layout/sidebar'
import { Header } from '@/components/layout/header'

// The same shell as the staff app, with the patient's own menu.
export default async function PortalLayout({ children }: { children: React.ReactNode }) {
  const profile = await getProfile()
  if (!profile || profile.role !== 'customer') redirect('/login')
  const groups = navFor('customer')

  return (
    <div className="flex h-dvh gap-5 overflow-hidden md:p-5">
      <Sidebar groups={groups} home="/portal" />
      <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-2">
        <Header profile={profile} unread={0} groups={groups} />
        <main className="flex-1 overflow-y-auto px-4 pb-10 pt-4 md:-mx-5 md:px-5">
          <div className="mx-auto max-w-5xl">{children}</div>
        </main>
      </div>
    </div>
  )
}
