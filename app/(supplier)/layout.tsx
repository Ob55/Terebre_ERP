import { redirect } from 'next/navigation'
import { LogOut } from 'lucide-react'
import { getProfile } from '@/lib/auth'

export default async function SupplierLayout({ children }: LayoutProps<'/'>) {
  const profile = await getProfile()
  if (!profile || !profile.active) redirect('/login')
  if (profile.role !== 'supplier') redirect('/dashboard')

  return (
    <div className="min-h-screen">
      <header className="flex h-16 items-center justify-between bg-sidebar px-6 text-white">
        <div className="flex items-center gap-2">
          <span className="size-7 rounded-md bg-primary text-primary-foreground grid place-items-center font-bold">T</span>
          <span className="font-semibold">Terebra supplier portal</span>
        </div>
        <div className="flex items-center gap-4">
          <span className="text-sm text-white/70">{profile.full_name || profile.email}</span>
          <form action="/auth/signout" method="post">
            <button className="rounded-md p-2 hover:bg-white/10" aria-label="Sign out"><LogOut className="size-5" /></button>
          </form>
        </div>
      </header>
      <main className="mx-auto max-w-5xl p-6">{children}</main>
    </div>
  )
}
