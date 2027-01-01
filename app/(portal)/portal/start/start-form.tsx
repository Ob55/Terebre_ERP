'use client'

import { useEffect, useRef, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowLeft, Check, Loader2, MessageCircle, Phone, User, Users } from 'lucide-react'
import { CONTACT_BY, CONTACT_TIMES, GOALS } from '@/lib/goals'
import { CONDITIONS, FEELING_MAX, MEDICATION_MAX } from '@/lib/patient'
import { field, primaryBtn, quietBtn } from '@/components/portal'
import { cn } from '@/lib/utils'
import { sendStart, skipStart, type StartRequest } from './actions'

const STEPS = ['Your goal', 'Who it is for', 'A little about it', 'How we reach you']
const EMPTY: StartRequest = {
  goals: [], otherGoal: '', careFor: 'me', personName: '', personAge: '', relationship: '', agreed: false, feeling: '', conditions: [], otherCondition: '',
  medication: '', allergies: '', height: '', weight: '', target: '', signs: [], contactBy: '', contactTime: '', consent: false, marketing: false,
}
const label = 'mb-2 block text-base font-medium', hint = 'font-normal text-muted-foreground'
const tile = (on: boolean) => cn('flex w-full cursor-pointer items-start gap-4 rounded-2xl border bg-card p-5 text-left transition-colors has-focus-visible:ring-2 has-focus-visible:ring-[#4A8C2A]', on ? 'border-[#4A8C2A] bg-accent' : 'hover:bg-muted/60')
const chip = (on: boolean) => cn('inline-flex min-h-11 cursor-pointer items-center rounded-full border px-4 text-base transition-colors has-focus-visible:ring-2 has-focus-visible:ring-[#4A8C2A]', on ? 'border-[#4A8C2A] bg-accent font-medium' : 'bg-card hover:bg-muted/60')

export function StartForm({ first, phone, minor, signs, saved, welcome }: { first: string; phone: string; minor: boolean; signs: string[]; saved: Partial<StartRequest>; welcome?: boolean }) {
  const router = useRouter()
  const [v, setV] = useState({ ...EMPTY, ...saved })
  const [step, setStep] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [pending, start] = useTransition()
  const top = useRef<HTMLHeadingElement>(null), moved = useRef(false)
  const set = (part: Partial<StartRequest>) => { setError(null); setV((old) => ({ ...old, ...part })) }
  const toggle = (key: 'goals' | 'conditions' | 'signs', item: string) => set({ [key]: v[key].includes(item) ? v[key].filter((x) => x !== item) : [...v[key], item] })
  useEffect(() => { if (moved.current) top.current?.focus() }, [step])   // a screen reader, and the page, start at the new question

  const other = v.careFor === 'other', child = other ? v.personAge !== '' && Number(v.personAge) < 18 : minor
  const whom = other ? v.personName.trim().split(' ')[0] || 'them' : 'you'

  const problem = () => {
    if (step === 0 && !v.goals.length && !v.otherGoal.trim()) return 'Choose at least one goal.'
    if (step === 1 && other && (!v.personName.trim() || v.personAge === '')) return 'Enter their name and age.'
    if (step === 1 && (other || child) && !v.agreed) return child ? 'A parent or guardian must agree first.' : 'They must agree before you share their health details.'
    if (step === 2 && v.feeling.trim().length < 3) return 'Tell us what is going on, in a few words.'
    if (step === 3 && (!v.contactBy || !v.contactTime)) return 'Choose how and when we should reach you.'
    if (step === 3 && !v.consent) return 'Tick the first box so the care team may read this.'
    return null
  }
  const go = (to: number) => { moved.current = true; setError(null); setStep(to) }
  const next = (e: React.FormEvent) => {
    e.preventDefault()
    const wrong = problem()
    if (wrong) return setError(wrong)
    if (step < 3) return go(step + 1)
    start(async () => {
      const r = await sendStart(v).catch(() => ({ error: 'No connection. Check your internet and try again.' }))
      if ('error' in r) return setError(r.error)
      router.replace('/portal')
      router.refresh()
    })
  }

  return (
    <div className="mx-auto max-w-4xl">
      <ol aria-label="Progress" className="mb-8 grid grid-cols-4 gap-2 md:mb-10">
        {STEPS.map((s, i) => (
          <li key={s} aria-current={i === step ? 'step' : undefined} className={cn('border-t-4 pt-2.5 text-sm', i <= step ? 'border-[#4A8C2A] font-medium' : 'border-border text-muted-foreground')}><span className="hidden sm:inline">{s}</span><span className="sr-only sm:hidden">{s}</span></li>
        ))}
      </ol>

      <form onSubmit={next} className="space-y-8">
        <div>
          {step === 0 && welcome && <p className="mb-2 text-base font-medium text-[#3F7A22]">Karibu{first && `, ${first}`}. It takes about 2 minutes.</p>}
          <h1 ref={top} tabIndex={-1} className="text-3xl font-semibold leading-tight tracking-tight text-balance outline-none md:text-[40px]">
            {['What do you want to achieve?', 'Who is this for?', `Tell us a little about ${other ? whom : 'how you feel'}`, 'How should we reach you?'][step]}
          </h1>
          <p className="mt-2 max-w-[60ch] text-base text-muted-foreground">
            {['Pick all that fit.', 'You can ask for yourself, a parent, a child or anyone you look after.', 'Only the care team reads this. Short answers are fine.', `We contact you within 1 working day on ${phone}.`][step]}
          </p>
        </div>

        {step === 0 && (
          <>
            <div className="grid gap-3 sm:grid-cols-2">
              {GOALS.map((g) => {
                const on = v.goals.includes(g.label)
                return (
                  <label key={g.label} className={tile(on)}>
                    <input type="checkbox" className="sr-only" checked={on} onChange={() => toggle('goals', g.label)} />
                    <span className="min-w-0 flex-1"><span className="block text-lg font-semibold">{g.label}</span><span className="block text-base text-muted-foreground">{g.desc}</span></span>
                    <span aria-hidden className={cn('mt-1 grid size-6 shrink-0 place-items-center rounded-full border', on ? 'border-[#4A8C2A] bg-[#4A8C2A] text-white' : 'border-border')}>{on && <Check className="size-4" />}</span>
                  </label>
                )
              })}
            </div>
            <div><label htmlFor="otherGoal" className={label}>Something else? Tell us.</label><input id="otherGoal" maxLength={100} value={v.otherGoal} onChange={(e) => set({ otherGoal: e.target.value })} className={field} /></div>
          </>
        )}

        {step === 1 && (
          <>
            <div className="grid gap-3 sm:grid-cols-2">
              {([['me', 'For me', User], ['other', 'For someone I care for', Users]] as const).map(([key, text, Icon]) => (
                <label key={key} className={cn(tile(v.careFor === key), 'items-center')}>
                  <input type="radio" name="careFor" className="sr-only" checked={v.careFor === key} onChange={() => set({ careFor: key, agreed: false })} />
                  <Icon className="size-6 text-[#4A8C2A]" /><span className="text-lg font-semibold">{text}</span>
                </label>
              ))}
            </div>
            {other && (
              <div className="grid gap-5 sm:grid-cols-[minmax(0,1fr)_8rem]">
                <div><label htmlFor="personName" className={label}>Their name</label><input id="personName" maxLength={150} value={v.personName} onChange={(e) => set({ personName: e.target.value })} className={field} /></div>
                <div><label htmlFor="personAge" className={label}>Age in years</label><input id="personAge" type="number" inputMode="numeric" min={0} max={120} value={v.personAge} onChange={(e) => set({ personAge: e.target.value, agreed: false })} className={field} /></div>
                <div className="sm:col-span-2"><label htmlFor="relationship" className={label}>Who are they to you? <span className={hint}>(optional)</span></label><input id="relationship" maxLength={60} placeholder="My mother, my son, my patient" value={v.relationship} onChange={(e) => set({ relationship: e.target.value })} className={field} /></div>
              </div>
            )}
            {(child || other) && (
              <div className="rounded-2xl bg-accent p-5 text-base">
                {child && <p className="mb-3">For anyone under 18 we need a parent or guardian to agree, and a doctor’s advice before any product.</p>}
                <label className="flex items-start gap-3">
                  <input type="checkbox" checked={v.agreed} onChange={(e) => set({ agreed: e.target.checked })} className="mt-1 size-5 shrink-0 accent-[#3F7A22]" />
                  <span>{child ? 'I am the parent or guardian, and I agree.' : `${v.personName.trim() || 'This person'} agrees that I share their health details with Terebra.`}</span>
                </label>
              </div>
            )}
          </>
        )}

        {step === 2 && (
          <>
            <div><label htmlFor="feeling" className={label}>What is going on, and since when?</label>
              <textarea id="feeling" rows={4} maxLength={FEELING_MAX} value={v.feeling} onChange={(e) => set({ feeling: e.target.value })} placeholder="My knees hurt in the morning, since about June." className={cn(field, 'h-auto py-3')} /></div>
            <fieldset>
              <legend className={label}>Anything a doctor has told {whom} about? <span className={hint}>(optional)</span></legend>
              <div className="flex flex-wrap gap-2.5">{CONDITIONS.map((c) => <label key={c} className={chip(v.conditions.includes(c))}><input type="checkbox" className="sr-only" checked={v.conditions.includes(c)} onChange={() => toggle('conditions', c)} />{c}</label>)}</div>
              <input aria-label="Another condition" placeholder="Another condition" maxLength={100} value={v.otherCondition} onChange={(e) => set({ otherCondition: e.target.value })} className={cn(field, 'mt-3')} />
            </fieldset>
            <div className="grid gap-5 sm:grid-cols-2">
              <div><label htmlFor="medication" className={label}>Medicine taken now <span className={hint}>(optional)</span></label><textarea id="medication" rows={2} maxLength={MEDICATION_MAX} value={v.medication} onChange={(e) => set({ medication: e.target.value })} placeholder="Name and how often" className={cn(field, 'h-auto py-3')} /></div>
              <div><label htmlFor="allergies" className={label}>Allergies <span className={hint}>(optional)</span></label><textarea id="allergies" rows={2} maxLength={500} value={v.allergies} onChange={(e) => set({ allergies: e.target.value })} placeholder="Medicine, food or plants" className={cn(field, 'h-auto py-3')} /></div>
            </div>
            {!other && v.goals.includes('Lose weight') && (
              <div className="grid gap-5 sm:grid-cols-3">
                {([['height', 'Height (cm)', 50, 250], ['weight', 'Weight now (kg)', 20, 300], ['target', 'Weight you want (kg)', 20, 300]] as const).map(([key, text, min, max]) => (
                  <div key={key}><label htmlFor={key} className={label}>{text} <span className={hint}>(optional)</span></label><input id={key} type="number" inputMode="decimal" step="0.1" min={min} max={max} value={v[key]} onChange={(e) => set({ [key]: e.target.value })} className={field} /></div>
                ))}
              </div>
            )}
            {signs.length > 0 && (
              <fieldset className="rounded-2xl border border-amber-300 bg-amber-50 p-5">
                <legend className="sr-only">Safety check</legend>
                <p className="text-lg font-semibold">Safety check</p>
                <p className="mt-1 text-base">Tick any that {other ? 'they have' : 'you have'} now. If there is one, a clinic comes first.</p>
                <div className="mt-4 grid gap-3 sm:grid-cols-2">{signs.map((s) => <label key={s} className="flex items-start gap-3 text-base"><input type="checkbox" checked={v.signs.includes(s)} onChange={() => toggle('signs', s)} className="mt-1 size-5 shrink-0 accent-[#B45309]" />{s}</label>)}</div>
              </fieldset>
            )}
          </>
        )}

        {step === 3 && (
          <>
            <fieldset>
              <legend className="sr-only">Call or WhatsApp</legend>
              <div className="grid gap-3 sm:grid-cols-2">
                {(Object.keys(CONTACT_BY) as (keyof typeof CONTACT_BY)[]).map((key) => {
                  const Icon = key === 'call' ? Phone : MessageCircle
                  return (
                    <label key={key} className={tile(v.contactBy === key)}>
                      <input type="radio" name="contactBy" className="sr-only" checked={v.contactBy === key} onChange={() => set({ contactBy: key })} />
                      <Icon className="mt-0.5 size-6 text-[#4A8C2A]" />
                      <span><span className="block text-lg font-semibold">{CONTACT_BY[key]}</span><span className="block text-base text-muted-foreground">{key === 'call' ? 'We talk it through' : 'We message to agree a time. Health details stay on the phone.'}</span></span>
                    </label>
                  )
                })}
              </div>
            </fieldset>
            <fieldset>
              <legend className={label}>Best time</legend>
              <div className="flex flex-wrap gap-2.5">{(Object.keys(CONTACT_TIMES) as (keyof typeof CONTACT_TIMES)[]).map((key) => <label key={key} className={chip(v.contactTime === key)}><input type="radio" name="contactTime" className="sr-only" checked={v.contactTime === key} onChange={() => set({ contactTime: key })} />{CONTACT_TIMES[key]}</label>)}</div>
            </fieldset>
            <div className="space-y-4 border-t pt-6 text-base">
              <label className="flex items-start gap-3"><input type="checkbox" checked={v.consent} onChange={(e) => set({ consent: e.target.checked })} className="mt-1 size-5 shrink-0 accent-[#3F7A22]" /><span>The Terebra care team may read these health details and contact me about them. Dispatch and marketing do not see them.</span></label>
              <label className="flex items-start gap-3 text-muted-foreground"><input type="checkbox" checked={v.marketing} onChange={(e) => set({ marketing: e.target.checked })} className="mt-1 size-5 shrink-0 accent-[#3F7A22]" /><span>Send me wellness tips and offers by SMS or WhatsApp (optional).</span></label>
            </div>
          </>
        )}

        {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-base text-red-800">{error}</p>}
        <div className="flex flex-wrap items-center gap-3">
          {step > 0 && <button type="button" onClick={() => go(step - 1)} disabled={pending} className={quietBtn}><ArrowLeft className="size-5" /> Back</button>}
          <button type="submit" disabled={pending} className={cn(primaryBtn, 'flex-1 sm:flex-none sm:px-10')}>{pending && <Loader2 className="size-5 animate-spin" />}{step < 3 ? 'Continue' : pending ? 'Sending' : 'Ask for my plan'}</button>
          {welcome && step === 0 && <button type="button" disabled={pending} onClick={() => start(async () => { await skipStart(); router.replace('/portal'); router.refresh() })} className="inline-flex h-12 items-center px-3 text-base text-muted-foreground underline-offset-4 hover:underline">Later</button>}
        </div>
      </form>
      <p className="mt-10 border-t pt-5 text-base text-muted-foreground">Keep taking the medicines your doctor prescribed. If you feel very unwell, go to the nearest clinic now.</p>
    </div>
  )
}
