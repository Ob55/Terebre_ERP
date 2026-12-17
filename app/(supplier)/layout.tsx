import Image from 'next/image'
import { redirect } from 'next/navigation'
import { LogOut } from 'lucide-react'
import { getProfile } from '@/lib/auth'
import { SessionGuard } from '@/components/layout/session-guard'
import logoWhite from '@/public/brand/logo-white.png'

export default async function SupplierLayout({ children }: LayoutProps<'/'>) {
  const profile = await getProfile()
  if (!profile || !profile.active) redirect('/login')
  if (profile.role !== 'supplier') redirect('/dashboard')

  return (
    <div className="min-h-dvh">
      <SessionGuard />
      <header className="bg-sidebar text-white">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-4 px-4 md:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <Image src={logoWhite} alt="Terebra Agri Services" priority className="h-7 w-auto" />
            <span className="hidden border-l border-white/15 pl-3 text-sm text-white/60 sm:inline">Supplier portal</span>
          </div>
          <div className="flex min-w-0 items-center gap-2">
            <span className="hidden truncate text-sm text-white/70 sm:inline">{profile.full_name || profile.email}</span>
            <form action="/auth/signout" method="post">
              <button className="grid size-10 place-items-center rounded-lg hover:bg-white/10" aria-label="Sign out" title="Sign out">
                <LogOut className="size-5" />
              </button>
            </form>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-4 py-6 md:px-6">{children}</main>
    </div>
  )
}
