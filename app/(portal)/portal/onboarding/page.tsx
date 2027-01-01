'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowLeft, ChevronRight, Heart, Loader2, Scale, Shield, Sparkles, User } from 'lucide-react'
import { CONDITIONS } from '@/lib/patient'
import { submitOnboarding, type OnboardingData } from './actions'

type Step = 'welcome' | 'body' | 'health' | 'goals' | 'consent'

const FAMILY_CONDITIONS = [
  'Diabetes', 'High blood pressure', 'Heart disease', 'Cancer', 'Stroke',
  'Kidney disease', 'Asthma', 'Mental health', 'Obesity', 'None',
]

const WELLNESS_GOALS = [
  { label: 'Lose weight', desc: 'With food, movement and support' },
  { label: 'Boost my energy', desc: 'Feel up to your day' },
  { label: 'Ease my joints', desc: 'Move with more comfort' },
  { label: 'Balance my hormones', desc: 'Support for your monthly rhythm' },
  { label: 'Manage my blood pressure', desc: 'Alongside your medicine' },
  { label: 'Manage my blood sugar', desc: 'Alongside your medicine' },
  { label: 'Calm my eczema-prone skin', desc: 'Gentle care, with your doctor' },
  { label: 'Talk to a herbalist', desc: 'Not sure? Let us chat' },
]

const REFERRAL_SOURCES = [
  'Friend or family', 'Doctor or practitioner', 'Social media', 'WhatsApp',
  'Online search', 'Event or market', 'Other',
]

const card = 'rounded-2xl border border-black/[0.06] bg-white p-5 shadow-sm'
const input = 'h-12 w-full rounded-xl border border-input bg-background px-4 text-[15px] outline-none focus:ring-2 focus:ring-[#7ED957]/50'
const btnPrimary = 'flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#1F2937] text-[15px] font-semibold text-white transition-colors hover:bg-[#1F2937]/90'
const btnSecondary = 'h-12 flex-1 rounded-xl bg-background text-[15px] font-medium border transition-shadow hover:bg-muted/50'

export default function OnboardingPage() {
  const router = useRouter()
  const [step, setStep] = useState<Step>('welcome')
  const [pending, start] = useTransition()
  const [error, setError] = useState<string | null>(null)

  const [weightKg, setWeightKg] = useState('')
  const [weightTarget, setWeightTarget] = useState('')
  const [heightCm, setHeightCm] = useState('')
  const [conditions, setConditions] = useState<string[]>([])
  const [otherCondition, setOtherCondition] = useState('')
  const [allergies, setAllergies] = useState('')
  const [medications, setMedications] = useState('')
  const [familyHistory, setFamilyHistory] = useState<string[]>([])
  const [selectedGoals, setSelectedGoals] = useState<string[]>([])
  const [otherGoal, setOtherGoal] = useState('')
  const [referralSource, setReferralSource] = useState('')
  const [consentHealth, setConsentHealth] = useState(false)
  const [consentMarketing, setConsentMarketing] = useState(false)
  const [consentReviews, setConsentReviews] = useState(false)

  const toggleList = (list: string[], item: string, setter: (v: string[]) => void) => {
    setter(list.includes(item) ? list.filter(x => x !== item) : [...list, item])
  }

  const chip = (label: string, selected: boolean, onClick: () => void) => (
    <button key={label} type="button" onClick={onClick}
      className={`rounded-lg px-3.5 py-2 text-sm ring-1 transition-colors ${
        selected ? 'bg-[#7ED957]/15 font-medium ring-[#7ED957] text-[#3F7A22]' : 'bg-white ring-black/10 hover:bg-muted/50'
      }`}>
      {label}
    </button>
  )

  const progress = { welcome: 0, body: 1, health: 2, goals: 3, consent: 4 }
  const totalSteps = 4

  async function submit() {
    setError(null)
    const allConditions = otherCondition.trim()
      ? [...conditions, otherCondition.trim()]
      : conditions

    const goalsText = [...selectedGoals, otherGoal.trim()].filter(Boolean).join('; ')

    const data: OnboardingData = {
      weight_kg: weightKg ? Number(weightKg) : null,
      weight_target_kg: weightTarget ? Number(weightTarget) : null,
      height_cm: heightCm ? Number(heightCm) : null,
      conditions: allConditions,
      allergies: allergies.trim() ? allergies.split(',').map(a => a.trim()).filter(Boolean) : [],
      current_medications: medications.trim() ? medications.split(',').map(m => m.trim()).filter(Boolean) : [],
      family_history: familyHistory.filter(f => f !== 'None'),
      wellness_goals: goalsText,
      consent_health: consentHealth,
      consent_marketing: consentMarketing,
      consent_reviews: consentReviews,
      referral_source: referralSource,
    }

    start(async () => {
      const result = await submitOnboarding(data)
      if (result.error) {
        setError(result.error)
        return
      }
      router.replace('/portal')
      router.refresh()
    })
  }

  return (
    <div className="grid items-start gap-8 xl:grid-cols-[minmax(280px,1fr)_minmax(0,2fr)]">
      <div className="rounded-2xl bg-[#0E1F14] p-7 text-white md:p-9 xl:sticky xl:top-0 xl:min-h-[60vh]">
        <h1 className="text-3xl font-semibold tracking-tight md:text-[40px] md:leading-tight">Terebra Botanicals</h1>
        <p className="mt-3 text-base text-primary">Quantum Wellness — from nature to soul</p>
      </div>

      <div className="space-y-6">
      {/* Progress bar */}
      {step !== 'welcome' && (
        <div className="flex gap-1">
          {Array.from({ length: totalSteps }).map((_, i) => (
            <div key={i} className={`h-1.5 flex-1 rounded-full transition-colors ${
              progress[step] > i ? 'bg-[#7ED957]' : 'bg-gray-200'
            }`} />
          ))}
        </div>
      )}

      {/* Welcome */}
      {step === 'welcome' && (
        <div className="space-y-5">
          <div className={card}>
            <div className="mb-4 grid size-14 place-items-center rounded-2xl bg-[#7ED957]/15">
              <Sparkles className="size-7 text-[#3F7A22]" />
            </div>
            <h2 className="text-xl font-semibold">Welcome to your wellness journey</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Tell us about yourself so we can personalise your experience. This takes about 3 minutes.
            </p>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            {[
              { icon: User, title: 'Your body', desc: 'Height, weight and targets' },
              { icon: Heart, title: 'Your health', desc: 'Conditions and medications' },
              { icon: Scale, title: 'Your goals', desc: 'What you want to achieve' },
              { icon: Shield, title: 'Your consent', desc: 'How we use your data' },
            ].map(({ icon: Icon, title, desc }) => (
              <div key={title} className="flex items-start gap-3 rounded-xl border bg-white p-4">
                <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-[#7ED957]/10">
                  <Icon className="size-5 text-[#3F7A22]" />
                </span>
                <div>
                  <p className="text-sm font-semibold">{title}</p>
                  <p className="text-xs text-muted-foreground">{desc}</p>
                </div>
              </div>
            ))}
          </div>

          <button type="button" onClick={() => setStep('body')} className={btnPrimary}>
            Get started <ChevronRight className="size-4" />
          </button>

          <button type="button" onClick={() => { start(async () => { await submitOnboarding({ weight_kg: null, weight_target_kg: null, height_cm: null, conditions: [], allergies: [], current_medications: [], family_history: [], wellness_goals: '', consent_health: false, consent_marketing: false }); router.replace('/portal'); router.refresh() }) }}
            className="w-full text-center text-sm text-muted-foreground hover:text-foreground">
            Skip for now
          </button>
        </div>
      )}

      {/* Step 1: Body */}
      {step === 'body' && (
        <div className="space-y-5">
          <div>
            <h2 className="text-lg font-semibold">Your body</h2>
            <p className="mt-1 text-sm text-muted-foreground">Help us understand your physical profile.</p>
          </div>

          <div className={card + ' space-y-4'}>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-sm font-medium">Height (cm)</label>
                <input type="number" min="50" max="250" step="0.1" placeholder="e.g. 170"
                  value={heightCm} onChange={e => setHeightCm(e.target.value)} className={input} />
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-medium">Current weight (kg)</label>
                <input type="number" min="20" max="300" step="0.1" placeholder="e.g. 72"
                  value={weightKg} onChange={e => setWeightKg(e.target.value)} className={input} />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium">Target weight (kg) <span className="text-muted-foreground font-normal">— optional</span></label>
              <input type="number" min="20" max="300" step="0.1" placeholder="e.g. 68"
                value={weightTarget} onChange={e => setWeightTarget(e.target.value)} className={input} />
              <p className="mt-1.5 text-xs text-muted-foreground">Leave blank if you are not tracking weight.</p>
            </div>

            {weightKg && heightCm && (
              <div className="rounded-lg bg-[#7ED957]/10 px-4 py-3">
                <p className="text-sm font-medium text-[#3F7A22]">
                  Your BMI: {(Number(weightKg) / ((Number(heightCm) / 100) ** 2)).toFixed(1)}
                </p>
              </div>
            )}
          </div>

          <div className="flex gap-3">
            <button type="button" onClick={() => setStep('welcome')} className={btnSecondary}>
              <ArrowLeft className="mr-1 inline size-4" /> Back
            </button>
            <button type="button" onClick={() => setStep('health')} className={btnPrimary}>
              Next: Health <ChevronRight className="size-4" />
            </button>
          </div>
        </div>
      )}

      {/* Step 2: Health */}
      {step === 'health' && (
        <div className="space-y-5">
          <div>
            <h2 className="text-lg font-semibold">Your health</h2>
            <p className="mt-1 text-sm text-muted-foreground">This helps Dr Githae prepare safe recommendations.</p>
          </div>

          <div className={card + ' space-y-5'}>
            <fieldset>
              <legend className="mb-2 text-sm font-medium">Conditions you have been diagnosed with</legend>
              <div className="flex flex-wrap gap-2">
                {CONDITIONS.map(c => chip(c, conditions.includes(c), () => toggleList(conditions, c, setConditions)))}
              </div>
              <input type="text" placeholder="Other condition" maxLength={100}
                value={otherCondition} onChange={e => setOtherCondition(e.target.value)}
                className={input + ' mt-3'} />
            </fieldset>

            <div>
              <label className="mb-1.5 block text-sm font-medium">Current medications</label>
              <textarea rows={2} placeholder="e.g. Metformin 500mg twice daily, Amlodipine 5mg once daily"
                value={medications} onChange={e => setMedications(e.target.value)}
                className="w-full rounded-xl border border-input bg-background px-4 py-3 text-[15px] outline-none focus:ring-2 focus:ring-[#7ED957]/50" />
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium">Allergies</label>
              <input type="text" placeholder="e.g. Penicillin, peanuts, pollen"
                value={allergies} onChange={e => setAllergies(e.target.value)} className={input} />
            </div>

            <fieldset>
              <legend className="mb-2 text-sm font-medium">Family history (conditions in close relatives)</legend>
              <div className="flex flex-wrap gap-2">
                {FAMILY_CONDITIONS.map(c => chip(c, familyHistory.includes(c), () => toggleList(familyHistory, c, setFamilyHistory)))}
              </div>
            </fieldset>
          </div>

          <div className="flex gap-3">
            <button type="button" onClick={() => setStep('body')} className={btnSecondary}>
              <ArrowLeft className="mr-1 inline size-4" /> Back
            </button>
            <button type="button" onClick={() => setStep('goals')} className={btnPrimary}>
              Next: Goals <ChevronRight className="size-4" />
            </button>
          </div>
        </div>
      )}

      {/* Step 3: Goals */}
      {step === 'goals' && (
        <div className="space-y-5">
          <div>
            <h2 className="text-lg font-semibold">What do you want to achieve?</h2>
            <p className="mt-1 text-sm text-muted-foreground">Pick as many as you like. This helps us recommend the right products.</p>
          </div>

          <div className={card + ' space-y-5'}>
            <div className="grid gap-2 sm:grid-cols-2">
              {WELLNESS_GOALS.map(({ label, desc }) => (
                <button key={label} type="button" onClick={() => toggleList(selectedGoals, label, setSelectedGoals)}
                  className={`flex items-start gap-3 rounded-xl p-3.5 text-left ring-1 transition-colors ${
                    selectedGoals.includes(label) ? 'bg-[#7ED957]/10 ring-[#7ED957]' : 'bg-white ring-black/10 hover:bg-muted/50'
                  }`}>
                  <span className={`mt-0.5 grid size-5 shrink-0 place-items-center rounded border text-xs ${
                    selectedGoals.includes(label) ? 'border-[#3F7A22] bg-[#3F7A22] text-white' : 'border-gray-300'
                  }`}>{selectedGoals.includes(label) ? '\u2713' : ''}</span>
                  <span>
                    <span className="block text-sm font-medium">{label}</span>
                    <span className="block text-xs text-muted-foreground">{desc}</span>
                  </span>
                </button>
              ))}
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium">Something else? Tell us.</label>
              <input type="text" placeholder="e.g. improve my sleep, reduce anxiety" maxLength={200}
                value={otherGoal} onChange={e => setOtherGoal(e.target.value)} className={input} />
            </div>
          </div>

          <div className={card}>
            <label className="mb-1.5 block text-sm font-medium">How did you hear about Terebra?</label>
            <select value={referralSource} onChange={e => setReferralSource(e.target.value)}
              className="h-12 w-full rounded-xl border border-input bg-background px-3 text-[15px] outline-none focus:ring-2 focus:ring-[#7ED957]/50">
              <option value="">Choose...</option>
              {REFERRAL_SOURCES.map(s => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>

          <div className="flex gap-3">
            <button type="button" onClick={() => setStep('health')} className={btnSecondary}>
              <ArrowLeft className="mr-1 inline size-4" /> Back
            </button>
            <button type="button" onClick={() => setStep('consent')} className={btnPrimary}>
              Next: Consent <ChevronRight className="size-4" />
            </button>
          </div>
        </div>
      )}

      {/* Step 4: Consent */}
      {step === 'consent' && (
        <div className="space-y-5">
          <div>
            <h2 className="text-lg font-semibold">Your consent</h2>
            <p className="mt-1 text-sm text-muted-foreground">We take your privacy seriously.</p>
          </div>

          <div className={card + ' space-y-4'}>
            <div className="flex items-start gap-3 rounded-xl bg-amber-50 p-3.5 text-sm text-amber-800">
              <Shield className="mt-0.5 size-5 shrink-0" />
              <p>Your health details are shared only with Dr Githae and the Terebra care team. They are never sold or used for marketing.</p>
            </div>

            <label className="flex items-start gap-3 text-sm">
              <input type="checkbox" checked={consentHealth} onChange={e => setConsentHealth(e.target.checked)}
                className="mt-0.5 size-4 shrink-0 accent-[#3F7A22]" />
              <span>I allow the Terebra care team and Dr Githae to read my health information and contact me about it.</span>
            </label>

            <label className="flex items-start gap-3 text-sm text-muted-foreground">
              <input type="checkbox" checked={consentMarketing} onChange={e => setConsentMarketing(e.target.checked)}
                className="mt-0.5 size-4 shrink-0 accent-[#3F7A22]" />
              <span>Send me product updates and wellness tips by SMS or WhatsApp (optional).</span>
            </label>

            <label className="flex items-start gap-3 text-sm text-muted-foreground">
              <input type="checkbox" checked={consentReviews} onChange={e => setConsentReviews(e.target.checked)}
                className="mt-0.5 size-4 shrink-0 accent-[#3F7A22]" />
              <span>Terebra may use my anonymised feedback or review in public materials (optional).</span>
            </label>
          </div>

          {error && (
            <p className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800">{error}</p>
          )}

          <div className="flex gap-3">
            <button type="button" onClick={() => setStep('goals')} className={btnSecondary}>
              <ArrowLeft className="mr-1 inline size-4" /> Back
            </button>
            <button type="button" onClick={submit} disabled={pending || !consentHealth} className={btnPrimary + ((!consentHealth) ? ' opacity-50 cursor-not-allowed' : '')}>
              {pending && <Loader2 className="size-4 animate-spin" />}
              {pending ? 'Saving...' : 'Complete setup'}
            </button>
          </div>
        </div>
      )}

      <p className="text-sm text-muted-foreground">
        Keep taking the medicines your doctor prescribed. Talk to your doctor before changing anything.
      </p>
      </div>
    </div>
  )
}
