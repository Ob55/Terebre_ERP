import Image from 'next/image'
import Link from 'next/link'
import { Home, ShoppingBag, Calendar, User } from 'lucide-react'
import logo from '@/public/brand/logo.png'

export const metadata = {
  title: { default: 'Terebra Botanicals', template: '%s · Terebra Botanicals' },
  description: 'Natural herbal teas, extracts and wellness by Terebra Agri Services.',
}

function NavLink({ href, icon: Icon, label }: { href: string; icon: typeof Home; label: string }) {
  return (
    <Link href={href} className="flex flex-col items-center gap-1 text-[11px] font-medium text-foreground/60 transition-colors hover:text-foreground">
      <Icon className="size-5" />
      {label}
    </Link>
  )
}

export default function PortalLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col bg-[#FAFAF8]">
      {/* Top bar */}
      <header className="sticky top-0 z-30 border-b bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-lg items-center justify-between px-4">
          <Link href="/portal" aria-label="Terebra Botanicals home">
            <Image src={logo} alt="Terebra Botanicals" className="h-7 w-auto" priority />
          </Link>
          <Link
            href="/portal/account"
            className="grid size-8 place-items-center rounded-full bg-[#7ED957]/15 text-[#3F7A22] transition-colors hover:bg-[#7ED957]/25"
          >
            <User className="size-4" />
          </Link>
        </div>
      </header>

      {/* Page content */}
      <main className="mx-auto w-full max-w-lg flex-1 px-4 pb-24 pt-5">
        {children}
      </main>

      {/* Bottom nav (mobile) */}
      <nav className="fixed inset-x-0 bottom-0 z-30 border-t bg-white/95 backdrop-blur-md safe-area-pb md:hidden">
        <div className="mx-auto flex max-w-lg items-center justify-around px-2 py-2">
          <NavLink href="/portal" icon={Home} label="Home" />
          <NavLink href="/portal/shop" icon={ShoppingBag} label="Shop" />
          <NavLink href="/portal/book" icon={Calendar} label="Book" />
          <NavLink href="/portal/account" icon={User} label="Account" />
        </div>
      </nav>
    </div>
  )
}
