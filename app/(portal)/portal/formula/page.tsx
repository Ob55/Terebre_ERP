'use client'

import { useState } from 'react'
import Link from 'next/link'
import { ArrowLeft, FlaskConical, Shield, ChevronRight } from 'lucide-react'

type Step = 'intro' | 'about' | 'health' | 'consent' | 'done'

export default function FormulaPage() {
  const [step, setStep] = useState<Step>('intro')

  if (step === 'done') {
    return (
      <div className="space-y-6">
        <div className="flex items-center gap-3">
          <Link href="/portal" className="grid size-8 place-items-center rounded-lg hover:bg-muted">
            <ArrowLeft className="size-4" />
          </Link>
          <h1 className="text-xl font-semibold">Request Submitted</h1>
        </div>
        <div className="rounded-2xl bg-white p-6 text-center shadow-sm ring-1 ring-black/[0.06]">
          <div className="mx-auto mb-4 grid size-14 place-items-center rounded-full bg-purple-50">
            <FlaskConical className="size-6 text-purple-700" />
          </div>
          <h2 className="text-lg font-semibold">We have your details</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Our team will review your information and Dr Githae will prepare
            a personal formula for you. We will contact you within 3 working days
            with a recommendation and quotation.
          </p>
          <Link
            href="/portal"
            className="mt-6 inline-flex h-10 items-center justify-center rounded-xl bg-[#7ED957] px-6 text-sm font-medium text-white transition-colors hover:bg-[#6BC448]"
          >
            Back to home
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Link href="/portal" className="grid size-8 place-items-center rounded-lg hover:bg-muted">
          <ArrowLeft className="size-4" />
        </Link>
        <div>
          <h1 className="text-xl font-semibold">Personal Formula</h1>
          <p className="text-sm text-muted-foreground">
            {step === 'intro' && 'Get a custom herbal blend'}
            {step === 'about' && 'Step 1 of 3: About you'}
            {step === 'health' && 'Step 2 of 3: Health details'}
            {step === 'consent' && 'Step 3 of 3: Consent'}
          </p>
        </div>
      </div>

      {/* Progress */}
      {step !== 'intro' && (
        <div className="flex gap-1">
          {(['about', 'health', 'consent'] as const).map((s, i) => (
            <div key={s} className={`h-1 flex-1 rounded-full ${
              ['about', 'health', 'consent'].indexOf(step) >= i ? 'bg-[#7ED957]' : 'bg-muted'
            }`} />
          ))}
        </div>
      )}

      {step === 'intro' && (
        <div className="space-y-4">
          <div className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-black/[0.06]">
            <div className="mb-3 grid size-11 place-items-center rounded-xl bg-purple-50">
              <FlaskConical className="size-5 text-purple-700" />
            </div>
            <h2 className="font-semibold">How it works</h2>
            <ol className="mt-3 space-y-2 text-sm text-muted-foreground">
              <li className="flex gap-3"><span className="grid size-6 shrink-0 place-items-center rounded-full bg-muted text-xs font-semibold">1</span>Tell us about yourself and your health goals</li>
              <li className="flex gap-3"><span className="grid size-6 shrink-0 place-items-center rounded-full bg-muted text-xs font-semibold">2</span>Share your current medicines (photos of labels)</li>
              <li className="flex gap-3"><span className="grid size-6 shrink-0 place-items-center rounded-full bg-muted text-xs font-semibold">3</span>Dr Githae reviews your case and prepares a formula</li>
              <li className="flex gap-3"><span className="grid size-6 shrink-0 place-items-center rounded-full bg-muted text-xs font-semibold">4</span>We send you a quotation and schedule delivery</li>
            </ol>
          </div>
          <div className="flex items-start gap-3 rounded-xl bg-amber-50 p-3.5 text-sm text-amber-800">
            <Shield className="mt-0.5 size-5 shrink-0" />
            <p>Your health details are shared only with Dr Githae and the Terebra care team. They are never used for marketing.</p>
          </div>
          <button
            type="button"
            onClick={() => setStep('about')}
            className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#7ED957] text-sm font-semibold text-white transition-colors hover:bg-[#6BC448]"
          >
            Get started <ChevronRight className="size-4" />
          </button>
        </div>
      )}

      {step === 'about' && (
        <div className="space-y-4 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-black/[0.06]">
          <div>
            <label htmlFor="full_name" className="mb-1 block text-sm font-medium">Full name</label>
            <input id="full_name" type="text" className="h-10 w-full rounded-lg border bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-[#7ED957]/50" />
          </div>
          <div>
            <label htmlFor="phone" className="mb-1 block text-sm font-medium">Phone number</label>
            <input id="phone" type="tel" placeholder="07XX XXX XXX" className="h-10 w-full rounded-lg border bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-[#7ED957]/50" />
          </div>
          <div>
            <label htmlFor="dob" className="mb-1 block text-sm font-medium">Date of birth</label>
            <input id="dob" type="date" className="h-10 w-full rounded-lg border bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-[#7ED957]/50" />
          </div>
          <div>
            <label htmlFor="sex" className="mb-1 block text-sm font-medium">Sex</label>
            <select id="sex" className="h-10 w-full rounded-lg border bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-[#7ED957]/50">
              <option value="">Select</option>
              <option value="female">Female</option>
              <option value="male">Male</option>
              <option value="prefer_not_to_say">Prefer not to say</option>
            </select>
          </div>
          <div>
            <label htmlFor="goals" className="mb-1 block text-sm font-medium">What do you need help with?</label>
            <textarea id="goals" rows={3} placeholder="Describe your wellness goals" className="w-full rounded-lg border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[#7ED957]/50" />
          </div>
          <button type="button" onClick={() => setStep('health')}
            className="h-11 w-full rounded-xl bg-[#7ED957] text-sm font-semibold text-white transition-colors hover:bg-[#6BC448]">
            Next: Health details
          </button>
        </div>
      )}

      {step === 'health' && (
        <div className="space-y-4 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-black/[0.06]">
          <div>
            <label htmlFor="conditions" className="mb-1 block text-sm font-medium">Conditions a doctor has diagnosed</label>
            <div className="mt-1 flex flex-wrap gap-2">
              {['Diabetes', 'High blood pressure', 'Heart', 'Kidney', 'Liver', 'Epilepsy', 'Cancer', 'HIV', 'None'].map((c) => (
                <label key={c} className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1.5 text-sm has-[:checked]:border-[#7ED957] has-[:checked]:bg-[#7ED957]/10">
                  <input type="checkbox" className="sr-only" />{c}
                </label>
              ))}
            </div>
          </div>
          <div>
            <label htmlFor="pregnancy" className="mb-1 block text-sm font-medium">Pregnant, trying to conceive or breastfeeding?</label>
            <select id="pregnancy" className="h-10 w-full rounded-lg border bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-[#7ED957]/50">
              <option value="">Select</option>
              <option value="no">No</option>
              <option value="yes">Yes</option>
              <option value="na">Not applicable</option>
            </select>
          </div>
          <div>
            <label htmlFor="medicines" className="mb-1 block text-sm font-medium">Current medicines</label>
            <textarea id="medicines" rows={3} placeholder="List each medicine, its strength and how often you take it" className="w-full rounded-lg border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[#7ED957]/50" />
          </div>
          <div>
            <label htmlFor="allergies" className="mb-1 block text-sm font-medium">Allergies</label>
            <input id="allergies" type="text" placeholder="Medicines, foods, plants or pollen" className="h-10 w-full rounded-lg border bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-[#7ED957]/50" />
          </div>
          <div>
            <label htmlFor="photos" className="mb-1 block text-sm font-medium">Photos of medicine packs and labels (optional)</label>
            <input id="photos" type="file" accept="image/*" multiple className="w-full text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-muted file:px-3 file:py-2 file:text-sm file:font-medium" />
          </div>
          <div className="flex gap-3">
            <button type="button" onClick={() => setStep('about')} className="h-11 flex-1 rounded-xl border text-sm font-medium transition-colors hover:bg-muted">Back</button>
            <button type="button" onClick={() => setStep('consent')} className="h-11 flex-1 rounded-xl bg-[#7ED957] text-sm font-semibold text-white transition-colors hover:bg-[#6BC448]">Next: Consent</button>
          </div>
        </div>
      )}

      {step === 'consent' && (
        <div className="space-y-4">
          <div className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-black/[0.06]">
            <p className="mb-4 text-sm text-muted-foreground">
              Terebra Agri Services Limited collects your health details to prepare a personal
              herbal wellness recommendation. Your details are shared with Dr Jack Githae
              (SAMTECH, Nyeri) and the Terebra care team. You can withdraw consent at any time
              from My Account.
            </p>
            <div className="space-y-3">
              <label className="flex items-start gap-3 text-sm">
                <input type="checkbox" className="mt-0.5 size-4 rounded border-gray-300 accent-[#7ED957]" />
                <span>Share my health details and photos with Dr Githae and the Terebra care team to prepare a wellness recommendation</span>
              </label>
              <label className="flex items-start gap-3 text-sm">
                <input type="checkbox" className="mt-0.5 size-4 rounded border-gray-300 accent-[#7ED957]" />
                <span>Use my contact details for my account, orders, invoices and delivery</span>
              </label>
              <label className="flex items-start gap-3 text-sm text-muted-foreground">
                <input type="checkbox" className="mt-0.5 size-4 rounded border-gray-300 accent-[#7ED957]" />
                <span>Send me updates and offers by SMS, WhatsApp or email (optional)</span>
              </label>
            </div>
          </div>
          <div className="flex gap-3">
            <button type="button" onClick={() => setStep('health')} className="h-11 flex-1 rounded-xl border text-sm font-medium transition-colors hover:bg-muted">Back</button>
            <button type="button" onClick={() => setStep('done')} className="h-11 flex-1 rounded-xl bg-[#7ED957] text-sm font-semibold text-white transition-colors hover:bg-[#6BC448]">Submit request</button>
          </div>
        </div>
      )}

      <p className="text-center text-xs text-muted-foreground">
        Keep taking the medicines your doctor prescribed. Talk to your doctor before changing anything.
      </p>
    </div>
  )
}
