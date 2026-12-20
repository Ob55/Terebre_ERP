import Link from 'next/link'
import { ArrowLeft, Package, FileText, Calendar, Heart, ChevronRight, LogOut } from 'lucide-react'

export const metadata = { title: 'My Account' }

const sections = [
  { href: '#orders', icon: Package, label: 'My orders', desc: 'Track orders and deliveries' },
  { href: '#invoices', icon: FileText, label: 'Invoices', desc: 'View and download invoices' },
  { href: '#appointments', icon: Calendar, label: 'Appointments', desc: 'Past and upcoming visits' },
  { href: '#wellness', icon: Heart, label: 'Wellness', desc: 'Your formula and care notes' },
] as const

export default function AccountPage() {
  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Link href="/portal" className="grid size-8 place-items-center rounded-lg hover:bg-muted">
          <ArrowLeft className="size-4" />
        </Link>
        <h1 className="text-xl font-semibold">My Account</h1>
      </div>

      {/* Profile card placeholder */}
      <div className="flex items-center gap-4 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-black/[0.06]">
        <div className="grid size-12 shrink-0 place-items-center rounded-full bg-[#7ED957]/15 text-lg font-bold text-[#3F7A22]">
          ?
        </div>
        <div className="min-w-0 flex-1">
          <p className="font-semibold">Guest</p>
          <p className="text-sm text-muted-foreground">Sign in to see your account</p>
        </div>
        <Link
          href="/login"
          className="inline-flex h-9 items-center rounded-xl bg-[#7ED957] px-4 text-sm font-medium text-white transition-colors hover:bg-[#6BC448]"
        >
          Sign in
        </Link>
      </div>

      {/* Account sections */}
      <div className="divide-y overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-black/[0.06]">
        {sections.map((s) => (
          <Link
            key={s.href}
            href={s.href}
            className="group flex items-center gap-3 px-4 py-3.5 transition-colors hover:bg-muted/50"
          >
            <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground">
              <s.icon className="size-4" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium">{s.label}</p>
              <p className="text-xs text-muted-foreground">{s.desc}</p>
            </div>
            <ChevronRight className="size-4 text-muted-foreground/40 transition-transform group-hover:translate-x-0.5" />
          </Link>
        ))}
      </div>

      {/* Quick links */}
      <div className="space-y-3">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Support</h2>
        <div className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-black/[0.06]">
          <p className="text-sm">
            Phone: <strong>+254 726 535597</strong>
          </p>
          <p className="mt-1 text-sm">
            Email: <strong>accounts@terebra.africa</strong>
          </p>
          <p className="mt-1 text-sm">
            M-Pesa: Paybill <strong>522522</strong>, Account <strong>1359216707</strong>
          </p>
        </div>
      </div>

      {/* Sign out */}
      <form action="/api/auth/signout" method="POST">
        <button
          type="submit"
          className="flex w-full items-center justify-center gap-2 rounded-xl border py-3 text-sm font-medium text-destructive transition-colors hover:bg-destructive/5"
        >
          <LogOut className="size-4" /> Sign out
        </button>
      </form>
    </div>
  )
}
