import Link from 'next/link'
import { ChevronRight, FileText, MessageSquare, Package, Receipt, ScrollText, ShoppingBag } from 'lucide-react'
import { getProfile } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'

export const metadata = { title: 'Dashboard' }

export default async function PortalHome() {
  const profile = await getProfile()
  if (!profile || profile.role !== 'customer') redirect('/login')

  const db = await createClient()
  const cid = profile.customer_id!

  const [inv, qt, rcpt, dn] = await Promise.all([
    db.from('invoices').select('id', { count: 'exact', head: true }).eq('customer_id', cid),
    db.from('quotations').select('id', { count: 'exact', head: true }).eq('customer_id', cid),
    db.from('receipts').select('id', { count: 'exact', head: true }).eq('customer_id', cid),
    db.from('delivery_notes').select('id', { count: 'exact', head: true }).eq('customer_id', cid),
  ])

  const docCards = [
    { href: '/portal/invoices', label: 'Invoices', count: inv.count ?? 0, icon: FileText, color: 'bg-blue-50 text-blue-700' },
    { href: '/portal/quotations', label: 'Quotations', count: qt.count ?? 0, icon: ScrollText, color: 'bg-amber-50 text-amber-700' },
    { href: '/portal/receipts', label: 'Receipts', count: rcpt.count ?? 0, icon: Receipt, color: 'bg-green-50 text-green-700' },
    { href: '/portal/deliveries', label: 'Deliveries', count: dn.count ?? 0, icon: Package, color: 'bg-purple-50 text-purple-700' },
  ]

  const quickActions = [
    { href: '/portal/shop', label: 'Browse products', desc: 'View and order from our catalogue', icon: ShoppingBag, color: 'bg-[#7ED957]/15 text-[#3F7A22]' },
    { href: '/portal/contact', label: 'Share feedback', desc: 'Tell us about your experience', icon: MessageSquare, color: 'bg-sky-50 text-sky-700' },
  ]

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold">Welcome, {profile.full_name}</h1>
        <p className="mt-1 text-muted-foreground">Order products, view your documents, and share your feedback.</p>
      </div>

      <section>
        <div className="grid gap-3 sm:grid-cols-2">
          {quickActions.map(({ href, label, desc, icon: Icon, color }) => (
            <Link key={href} href={href}
                  className="group flex items-center gap-4 rounded-xl border bg-white p-5 shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md">
              <span className={`grid size-12 shrink-0 place-items-center rounded-lg ${color}`}>
                <Icon className="size-6" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{label}</p>
                <p className="mt-0.5 text-sm text-muted-foreground">{desc}</p>
              </div>
              <ChevronRight className="size-5 text-muted-foreground/40 transition-transform group-hover:translate-x-0.5" />
            </Link>
          ))}
        </div>
      </section>

      <section>
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted-foreground">Your documents</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {docCards.map(({ href, label, count, icon: Icon, color }) => (
            <Link key={href} href={href}
                  className="flex items-center gap-4 rounded-xl border bg-white p-5 shadow-sm transition-shadow hover:shadow-md">
              <span className={`grid size-12 place-items-center rounded-lg ${color}`}>
                <Icon className="size-6" />
              </span>
              <div>
                <p className="text-2xl font-semibold">{count}</p>
                <p className="text-sm text-muted-foreground">{label}</p>
              </div>
            </Link>
          ))}
        </div>
      </section>
    </div>
  )
}
