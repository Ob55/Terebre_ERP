import Link from 'next/link'
import Image from 'next/image'
import { ShoppingBag, Calendar, FlaskConical, MessageCircle, ChevronRight } from 'lucide-react'
import logo from '@/public/brand/logo.png'

export const metadata = { title: 'Welcome' }

const doors = [
  {
    href: '/portal/shop',
    icon: ShoppingBag,
    title: 'Shop',
    description: 'Browse our herbal teas, extracts and wellness products',
    color: 'bg-[#7ED957]/15 text-[#3F7A22]',
  },
  {
    href: '/portal/book',
    icon: Calendar,
    title: 'Book Dr Githae',
    description: 'Schedule a consultation with our herbalist',
    color: 'bg-amber-50 text-amber-700',
  },
  {
    href: '/portal/formula',
    icon: FlaskConical,
    title: 'Personal Formula',
    description: 'Get a custom herbal blend made for you',
    color: 'bg-purple-50 text-purple-700',
  },
  {
    href: '/portal/contact',
    icon: MessageCircle,
    title: 'Talk to Us',
    description: 'Ask a question or tell us about an issue',
    color: 'bg-sky-50 text-sky-700',
  },
] as const

export default function PortalHome() {
  return (
    <div className="space-y-8">
      {/* Hero */}
      <section className="text-center">
        <div className="mx-auto mb-4 flex size-16 items-center justify-center rounded-2xl bg-white shadow-sm ring-1 ring-black/[0.06]">
          <Image src={logo} alt="" className="size-10 object-contain" />
        </div>
        <h1 className="text-2xl font-semibold tracking-tight">Terebra Botanicals</h1>
        <p className="mt-1.5 text-sm text-muted-foreground">
          Natural herbal wellness, formulated by Dr. Jack Githae
        </p>
      </section>

      {/* Four doors */}
      <section className="grid gap-3">
        {doors.map((door) => (
          <Link
            key={door.href}
            href={door.href}
            className="group flex items-center gap-4 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-black/[0.06] transition-all hover:-translate-y-0.5 hover:shadow-md"
          >
            <span className={`grid size-12 shrink-0 place-items-center rounded-xl ${door.color}`}>
              <door.icon className="size-5" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-semibold">{door.title}</p>
              <p className="mt-0.5 text-sm text-muted-foreground">{door.description}</p>
            </div>
            <ChevronRight className="size-5 text-muted-foreground/40 transition-transform group-hover:translate-x-0.5 group-hover:text-muted-foreground" />
          </Link>
        ))}
      </section>

      {/* Info strip */}
      <section className="rounded-xl bg-white p-4 text-center text-sm text-muted-foreground shadow-sm ring-1 ring-black/[0.06]">
        <p>Pay via M-Pesa Paybill <strong className="text-foreground">522522</strong></p>
        <p className="mt-0.5">Account <strong className="text-foreground">1359216707</strong></p>
      </section>

      {/* Disclaimer */}
      <p className="text-center text-xs text-muted-foreground">
        Keep taking the medicines your doctor prescribed. Talk to your doctor before changing anything.
      </p>
    </div>
  )
}
