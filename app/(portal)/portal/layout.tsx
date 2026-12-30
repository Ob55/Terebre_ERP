import Link from 'next/link'
import Image from 'next/image'
import { redirect } from 'next/navigation'
import { FileText, HeartPulse, Home, LogOut, MessageSquare, Package, Receipt, ScrollText, ShoppingBag, User } from 'lucide-react'
import { getProfile } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import logo from '@/public/brand/logo.png'
import ignisLogo from '@/public/brand/ignis-logo.png'

const NAV = [
  { href: '/portal', label: 'Home', icon: Home },
  { href: '/portal/health', label: 'My health', icon: HeartPulse },
  { href: '/portal/shop', label: 'Shop', icon: ShoppingBag },
  { href: '/portal/invoices', label: 'Invoices', icon: FileText },
  { href: '/portal/quotations', label: 'Quotations', icon: ScrollText },
  { href: '/portal/receipts', label: 'Receipts', icon: Receipt },
  { href: '/portal/deliveries', label: 'Deliveries', icon: Package },
  { href: '/portal/contact', label: 'Feedback', icon: MessageSquare },
  { href: '/portal/account', label: 'My Account', icon: User },
]

export default async function PortalLayout({ children }: { children: React.ReactNode }) {
  const profile = await getProfile()
  if (!profile || profile.role !== 'customer') redirect('/login')

  const supabase = await createClient()
  const { data: customer } = await supabase.from('customers')
    .select('full_name, customer_no').eq('id', profile.customer_id!).single()

  return (
    <div className="min-h-dvh bg-background">
      <header className="sticky top-0 z-30 border-b bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3 sm:px-6">
          <Link href="/portal" className="flex items-center gap-2">
            <Image src={logo} alt="Terebra Agri Services" className="h-7 w-auto" />
          </Link>
          <div className="flex items-center gap-4">
            <span className="hidden text-sm text-muted-foreground sm:inline">
              {customer?.full_name ?? profile.full_name}
              {customer?.customer_no && <span className="ml-1 text-xs">({customer.customer_no})</span>}
            </span>
            <form action={async () => {
              'use server'
              const s = await createClient()
              await s.auth.signOut()
              redirect('/login')
            }}>
              <button type="submit" className="inline-flex items-center gap-1 whitespace-nowrap text-sm text-muted-foreground hover:text-foreground">
                <LogOut className="size-4" /> Sign out
              </button>
            </form>
          </div>
        </div>
      </header>

      <nav className="border-b bg-white">
        <div className="mx-auto flex max-w-5xl gap-1 overflow-x-auto px-4 sm:px-6">
          {NAV.map(({ href, label, icon: Icon }) => (
            <Link key={href} href={href}
                  className="flex items-center gap-1.5 whitespace-nowrap border-b-2 border-transparent px-3 py-2.5 text-sm font-medium text-muted-foreground transition-colors hover:border-primary hover:text-foreground">
              <Icon className="size-4" /> {label}
            </Link>
          ))}
        </div>
      </nav>

      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
        {children}
      </main>

      <footer className="border-t py-4">
        <div className="mx-auto flex max-w-5xl items-center gap-2 px-4 sm:px-6">
          <span className="text-xs text-muted-foreground">Powered by</span>
          <Image src={ignisLogo} alt="Ignis Innovation" className="h-6 w-auto rounded" />
        </div>
      </footer>
    </div>
  )
}
