'use client'

import { useState } from 'react'
import Link from 'next/link'
import { HelpPanel, PortalHead, Split, field, panel, primaryBtn, quietBtn } from '@/components/portal'
import { Shield, ChevronRight } from 'lucide-react'

type Step = 'intro' | 'about' | 'health' | 'consent' | 'done'

export default function FormulaPage() {
  const [step, setStep] = useState<Step>('intro')

  if (step === 'done') {
    return (
      <div>
        <PortalHead title="Request submitted" />
        <div className={`${panel} md:p-10`}>
          <h2 className="text-2xl font-semibold tracking-tight">We have your details</h2>
          <p className="mt-2 max-w-[60ch] text-base text-muted-foreground">
            Our team will review your information and Dr Githae will prepare
            a personal formula for you. We will contact you within 3 working days
            with a recommendation and quotation.
          </p>
          <Link
            href="/portal"
            className={`${primaryBtn} mt-6`}
          >
            Back to home
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div>
      <PortalHead title="Custom formula">
        {step === 'intro' && 'A herbal blend prepared for you.'}
        {step === 'about' && 'Step 1 of 3: About you'}
        {step === 'health' && 'Step 2 of 3: Health details'}
        {step === 'consent' && 'Step 3 of 3: Consent'}
      </PortalHead>
      <Split>
        <div className="space-y-6">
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
          <div className={panel}>
            <h2 className="text-xl font-semibold tracking-tight">How it works</h2>
            <ol className="mt-6 grid gap-x-10 gap-y-8 text-base md:grid-cols-2">
              <li className="flex items-start gap-4"><span className="w-9 shrink-0 text-4xl font-semibold leading-none tabular-nums text-[#4A8C2A]">1</span>Tell us about yourself and your health goals</li>
              <li className="flex items-start gap-4"><span className="w-9 shrink-0 text-4xl font-semibold leading-none tabular-nums text-[#4A8C2A]">2</span>Share your current medicines (photos of labels)</li>
              <li className="flex items-start gap-4"><span className="w-9 shrink-0 text-4xl font-semibold leading-none tabular-nums text-[#4A8C2A]">3</span>Dr Githae reviews your case and prepares a formula</li>
              <li className="flex items-start gap-4"><span className="w-9 shrink-0 text-4xl font-semibold leading-none tabular-nums text-[#4A8C2A]">4</span>We send you a quotation and schedule delivery</li>
            </ol>
          </div>
          <button
            type="button"
            onClick={() => setStep('about')}
            className={`${primaryBtn} w-full sm:w-auto`}
          >
            Get started <ChevronRight className="size-4" />
          </button>
        </div>
      )}

      {step === 'about' && (
        <div className="grid gap-5 rounded-2xl border bg-card p-5 md:grid-cols-2 md:p-7">
          <div>
            <label htmlFor="full_name" className="mb-2 block text-base font-medium">Full name</label>
            <input id="full_name" type="text" className={field} />
          </div>
          <div>
            <label htmlFor="phone" className="mb-2 block text-base font-medium">Phone number</label>
            <input id="phone" type="tel" placeholder="07XX XXX XXX" className={field} />
          </div>
          <div>
            <label htmlFor="dob" className="mb-2 block text-base font-medium">Date of birth</label>
            <input id="dob" type="date" className={field} />
          </div>
          <div>
            <label htmlFor="sex" className="mb-2 block text-base font-medium">Sex</label>
            <select id="sex" className={field}>
              <option value="">Select</option>
              <option value="female">Female</option>
              <option value="male">Male</option>
              <option value="prefer_not_to_say">Prefer not to say</option>
            </select>
          </div>
          <div className="md:col-span-2">
            <label htmlFor="goals" className="mb-2 block text-base font-medium">What do you need help with?</label>
            <textarea id="goals" rows={3} placeholder="Describe your wellness goals" className={`${field} h-auto py-3`} />
          </div>
          <button type="button" onClick={() => setStep('health')}
            className={`${primaryBtn} md:col-span-2 md:justify-self-start`}>
            Next: Health details
          </button>
        </div>
      )}

      {step === 'health' && (
        <div className="grid gap-5 rounded-2xl border bg-card p-5 md:grid-cols-2 md:p-7">
          <div className="md:col-span-2">
            <label htmlFor="conditions" className="mb-2 block text-base font-medium">Conditions a doctor has diagnosed</label>
            <div className="mt-1 flex flex-wrap gap-2">
              {['Diabetes', 'High blood pressure', 'Heart', 'Kidney', 'Liver', 'Epilepsy', 'Cancer', 'HIV', 'None'].map((c) => (
                <label key={c} className="inline-flex min-h-11 cursor-pointer items-center rounded-xl border px-4 text-base has-focus-visible:ring-2 has-focus-visible:ring-ring has-[:checked]:border-[#7ED957] has-[:checked]:bg-[#7ED957]/10">
                  <input type="checkbox" className="sr-only" />{c}
                </label>
              ))}
            </div>
          </div>
          <div>
            <label htmlFor="pregnancy" className="mb-2 block text-base font-medium">Pregnant, trying to conceive or breastfeeding?</label>
            <select id="pregnancy" className={field}>
              <option value="">Select</option>
              <option value="no">No</option>
              <option value="yes">Yes</option>
              <option value="na">Not applicable</option>
            </select>
          </div>
          <div className="md:col-span-2">
            <label htmlFor="medicines" className="mb-2 block text-base font-medium">Current medicines</label>
            <textarea id="medicines" rows={3} placeholder="List each medicine, its strength and how often you take it" className={`${field} h-auto py-3`} />
          </div>
          <div>
            <label htmlFor="allergies" className="mb-2 block text-base font-medium">Allergies</label>
            <input id="allergies" type="text" placeholder="Medicines, foods, plants or pollen" className={field} />
          </div>
          <div>
            <label htmlFor="photos" className="mb-2 block text-base font-medium">Photos of medicine packs and labels (optional)</label>
            <input id="photos" type="file" accept="image/*" multiple className="w-full text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-muted file:px-3 file:py-2 file:text-sm file:font-medium" />
          </div>
          <div className="flex gap-3 md:col-span-2">
            <button type="button" onClick={() => setStep('about')} className={quietBtn}>Back</button>
            <button type="button" onClick={() => setStep('consent')} className={primaryBtn}>Next: Consent</button>
          </div>
        </div>
      )}

      {step === 'consent' && (
        <div className="space-y-4">
          <div className={panel}>
            <p className="mb-5 max-w-[70ch] text-base text-muted-foreground">
              Terebra Agri Services Limited collects your health details to prepare a personal
              herbal wellness recommendation. Your details are shared with Dr Jack Githae
              (SAMTECH, Nyeri) and the Terebra care team. You can withdraw consent at any time
              from My Account.
            </p>
            <div className="space-y-3">
              <label className="flex items-start gap-3 text-base">
                <input type="checkbox" className="mt-0.5 size-5 shrink-0 rounded border-gray-300 accent-[#7ED957]" />
                <span>Share my health details and photos with Dr Githae and the Terebra care team to prepare a wellness recommendation</span>
              </label>
              <label className="flex items-start gap-3 text-base">
                <input type="checkbox" className="mt-0.5 size-5 shrink-0 rounded border-gray-300 accent-[#7ED957]" />
                <span>Use my contact details for my account, orders, invoices and delivery</span>
              </label>
              <label className="flex items-start gap-3 text-sm text-muted-foreground">
                <input type="checkbox" className="mt-0.5 size-5 shrink-0 rounded border-gray-300 accent-[#7ED957]" />
                <span>Send me updates and offers by SMS, WhatsApp or email (optional)</span>
              </label>
            </div>
          </div>
          <div className="flex gap-3">
            <button type="button" onClick={() => setStep('health')} className={quietBtn}>Back</button>
            <button type="button" onClick={() => setStep('done')} className={primaryBtn}>Submit request</button>
          </div>
        </div>
      )}

        </div>
        <aside className="space-y-6">
          <p className="rounded-2xl bg-accent p-6 text-base leading-relaxed text-accent-foreground">Keep taking the medicines your doctor prescribed. Talk to your doctor before changing anything.</p>
          <div className="flex items-start gap-3 rounded-2xl border p-6 text-base">
            <Shield className="mt-0.5 size-5 shrink-0 text-[#4A8C2A]" />
            <p>Your health details are shared only with Dr Githae and the Terebra care team. They are never used for marketing.</p>
          </div>
          <HelpPanel />
        </aside>
      </Split>
    </div>
  )
}
