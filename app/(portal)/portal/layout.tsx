import { redirect } from 'next/navigation'
import { headers } from 'next/headers'
import { getProfile } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { navFor } from '@/lib/nav'
import { Sidebar } from '@/components/layout/sidebar'
import { Header } from '@/components/layout/header'

export default async function PortalLayout({ children }: { children: React.ReactNode }) {
  const profile = await getProfile()
  if (!profile || profile.role !== 'customer') redirect('/login')

  const h = await headers()
  const pathname = h.get('x-next-pathname') ?? h.get('x-invoke-path') ?? ''
  const isOnboarding = pathname.startsWith('/portal/onboarding')

  if (!isOnboarding && profile.customer_id) {
    const db = await createClient()
    const { data: cust } = await db.from('customers').select('onboarded_at').eq('id', profile.customer_id).single()
    if (cust && !cust.onboarded_at) redirect('/portal/onboarding')
  }

  if (isOnboarding) {
    return <>{children}</>
  }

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
