import Image from 'next/image'
import { FileText, PackageCheck, Smartphone } from 'lucide-react'
import logoWhite from '@/public/brand/logo-white.png'
import markWhite from '@/public/brand/mark-white.png'
import ignisLogo from '@/public/brand/ignis-logo.png'

const POINTS = [
  { icon: PackageCheck, title: 'Purchasing and stock', body: 'Orders to suppliers, goods received and stock for every product line.' },
  { icon: FileText, title: 'Sales and invoices', body: 'Sales orders, invoices and statements your customers can open on their phones.' },
  { icon: Smartphone, title: 'M-Pesa collections', body: 'Paybill payments matched to invoices automatically, with receipts by email.' },
]

export default function AuthLayout({ children }: LayoutProps<'/'>) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1.05fr_1fr]">
      {/* Brand panel */}
      <aside className="relative hidden overflow-hidden bg-sidebar lg:flex lg:flex-col lg:justify-between lg:p-12 xl:p-16">
        <Image
          src={markWhite}
          alt=""
          aria-hidden
          className="pointer-events-none absolute -bottom-24 -right-28 w-[520px] max-w-none opacity-[0.05]"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute -left-40 -top-40 size-[480px] rounded-full bg-primary/15 blur-[120px]"
        />
        <Image src={logoWhite} alt="Terebra Agri Services" priority className="relative h-10 w-auto self-start" />

        <div className="relative max-w-lg">
          <h2 className="text-4xl font-semibold leading-[1.1] tracking-tight text-white xl:text-[2.75rem]">
            Quantum Wellness<br />
            <span className="text-primary">in the New Earth.</span>
          </h2>
          <ul className="mt-10 space-y-6">
            {POINTS.map(({ icon: Icon, title, body }) => (
              <li key={title} className="flex gap-4">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-white/[0.06] ring-1 ring-white/10">
                  <Icon className="size-5 text-primary" />
                </span>
                <div>
                  <p className="font-medium text-white">{title}</p>
                  <p className="mt-0.5 text-sm leading-relaxed text-white/55">{body}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <div className="relative flex items-center gap-3">
          <span className="text-xs text-white/40">Site powered by</span>
          <Image src={ignisLogo} alt="Ignis Innovation Limited" className="h-8 w-auto rounded" />
        </div>
      </aside>

      {/* Form */}
      <main className="flex items-center justify-center overflow-x-hidden bg-background px-6 py-10 sm:px-8">
        <div className="w-full max-w-[400px] animate-rise">{children}</div>
      </main>
    </div>
  )
}
