import Link from 'next/link'
import { Check } from 'lucide-react'
import { CONTACT_TIMES } from '@/lib/goals'
import { date, dateTime, money } from '@/lib/format'
import type { Journey } from '@/lib/journey'
import { cn } from '@/lib/utils'
import { primaryBtn } from '@/components/portal'

/** Shown instead of any Pay button until the care team clears the warning sign. */
export const ClinicFirst = () => (
  <section role="alert" className="rounded-2xl border border-amber-300 bg-amber-50 p-5 md:p-7">
    <h2 className="text-2xl font-semibold tracking-tight">Please visit a clinic first</h2>
    <p className="mt-2 max-w-[65ch] text-base">You told us about a warning sign. See a doctor or go to the nearest clinic before taking any of our products. We will call you too. Ordering opens again once our care team has spoken with you.</p>
    <a href="tel:+254726535597" className="mt-5 inline-flex h-12 items-center rounded-xl bg-sidebar px-6 text-base font-medium text-white hover:bg-sidebar/85">Call us: +254 726 535597</a>
  </section>
)

function say(j: Journey): { title: string; text: string; href?: string; button?: string } {
  const r = j.report, by = r?.contact_by === 'whatsapp' ? 'WhatsApp' : 'call'
  switch (j.next) {
    case 'start': return { title: 'What do you want to achieve?', text: 'Pick your goal and answer a few short questions. We contact you within 1 working day.', href: '/portal/start', button: 'Start my plan' }
    case 'visit': return { title: 'Your appointment is booked', text: `${j.visit!.practitioner}, ${dateTime(j.visit!.scheduled_at)}. Telling us a little before then helps.`, href: '/portal/start', button: 'Tell us a little' }
    case 'call': return r!.tries > 0
      ? { title: 'We tried to reach you', text: `Last try: ${dateTime(r!.last_try_at)}. We will try again, or you can call us on +254 726 535597.`, href: '/portal/start', button: 'Change the time' }
      : { title: by === 'call' ? 'We will call you' : 'We will WhatsApp you', text: `Within 1 working day${r!.contact_time ? `. Your best time: ${CONTACT_TIMES[r!.contact_time as keyof typeof CONTACT_TIMES].toLowerCase()}` : ''}.`, href: '/portal/start', button: 'Change my answers' }
    case 'preparing': return { title: 'Your plan is being prepared', text: `We spoke on ${date(r!.called_at)}. A practitioner approves your plan before you pay anything.` }
    case 'plan': return { title: 'Your plan is ready', text: `Approved by ${j.plan!.doctor_name}. See what is in it and the price.`, href: '/portal/plan', button: 'See my plan' }
    case 'pay': return { title: 'One step left: payment', text: `Order ${j.order!.so_no}, ${money(j.invoice!.total)}. We start packing when it is paid.`, href: j.order!.web_key ? `/portal/shop/${j.order!.web_key}` : `/portal/pay/${j.invoice!.id}`, button: 'Pay with M-Pesa' }
    case 'packing': return { title: 'Paid. We are packing it', text: `Order ${j.order!.so_no} leaves within 48 hours of payment, on working days.`, href: '/portal/deliveries', button: 'Follow my delivery' }
    case 'on_the_way': return { title: j.delivery!.status === 'out_for_delivery' ? 'Arriving soon' : 'On its way to you', text: j.delivery!.dispatched_at ? `Sent ${dateTime(j.delivery!.dispatched_at)}.` : `Delivery note ${j.delivery!.dn_no}.`, href: '/portal/deliveries', button: 'Follow my delivery' }
    default: return { title: 'Delivered. Karibu nyumbani', text: 'How are you feeling? Tell us, or order again when you are running low.', href: '/portal/plan', button: 'Order again' }
  }
}

export function JourneyTracker({ j, here }: { j: Journey; here?: boolean }) {
  if (j.clinicFirst) return <ClinicFirst />
  const s = say(j), now = j.steps.findIndex((x) => !x.done)
  const code = j.next === 'on_the_way' ? j.delivery?.delivery_code : null
  return (
    <section aria-label="Where you are" className="overflow-hidden rounded-2xl bg-[#0E1F14] text-white">
      <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-6 p-6 md:p-9">
        <div className="min-w-0 max-w-[60ch]">
          <h2 className="text-2xl font-semibold leading-tight tracking-tight text-balance md:text-4xl">{s.title}</h2>
          <p className="mt-2.5 text-base text-white/80 md:text-lg">{s.text}</p>
          {code && <p className="mt-4 text-base">Give the rider this code: <strong className="ml-1 font-mono text-2xl tracking-widest text-primary">{code}</strong></p>}
        </div>
        {s.href && !(here && s.href === '/portal/deliveries') && <Link href={j.next === 'arrived' && !j.plan ? '/portal/shop' : s.href} className={cn(primaryBtn, 'w-full sm:w-auto')}>{s.button}</Link>}
      </div>
      {j.next !== 'start' && (
        <ol className="flex border-t border-white/15 px-3 py-5 md:px-9 md:py-6">
          {j.steps.map((x, i) => (
            <li key={x.label} aria-current={i === now ? 'step' : undefined} className="relative flex-1 text-center">
              {i > 0 && <span aria-hidden className={cn('absolute right-1/2 top-3.5 h-0.5 w-full', x.done ? 'bg-primary' : 'bg-white/20')} />}
              <span className={cn('relative mx-auto grid size-7 place-items-center rounded-full text-sm font-semibold', x.done ? 'bg-primary text-[#0E1F14]' : i === now ? 'bg-[#0E1F14] ring-2 ring-primary' : 'bg-[#0E1F14] text-white/60 ring-1 ring-white/30')}>{x.done ? <Check className="size-4" /> : i + 1}</span>
              <span className={cn('mt-2 block text-xs md:text-base', x.done || i === now ? 'font-medium' : 'text-white/60')}>{x.label}<span className="sr-only">{x.done ? ', done' : i === now ? ', next' : ''}</span></span>
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}
