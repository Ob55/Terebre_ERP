'use client'

import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { CONDITIONS, FEELING_MAX, MEDICATION_MAX, OTHER_MAX, type Health } from '@/lib/patient'

// What a patient tells the doctor: used at sign-up and on My health.
export function HealthFields({ value, onChange, large }: { value: Health; onChange: (v: Health) => void; large?: boolean }) {
  const set = (part: Partial<Health>) => onChange({ ...value, ...part })
  const box = large ? 'rounded-xl bg-background px-3.5 py-3 text-[15px]' : 'rounded-lg text-sm'
  return (
    <>
      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">Medical condition</legend>
        <p className="text-sm text-muted-foreground">Tap everything that applies to you.</p>
        <div className="flex flex-wrap gap-2 pt-1">
          {CONDITIONS.map((c) => {
            const on = value.conditions.includes(c)
            return (
              <label key={c} className={`flex min-h-10 cursor-pointer items-center rounded-lg px-3 text-sm ring-1 transition-colors has-focus-visible:ring-2 has-focus-visible:ring-ring ${
                on ? 'bg-primary/15 font-medium ring-primary' : 'bg-white ring-black/10 hover:bg-muted/50'}`}>
                <input type="checkbox" className="sr-only" checked={on}
                       onChange={() => set({ conditions: on ? value.conditions.filter((x) => x !== c) : [...value.conditions, c] })} />
                {c}
              </label>
            )
          })}
        </div>
        <Input aria-label="Other condition" placeholder="Other condition (type it here)" maxLength={OTHER_MAX} value={value.other}
               onChange={(e) => set({ other: e.target.value })} className={large ? 'h-12 rounded-xl bg-background text-[15px]' : 'h-11 rounded-lg text-sm'} />
      </fieldset>
      <div className="space-y-2">
        <Label htmlFor="feeling">How do you feel?</Label>
        <Textarea id="feeling" required rows={4} maxLength={FEELING_MAX} value={value.feeling} onChange={(e) => set({ feeling: e.target.value })}
                  placeholder="Explain to the doctor what is troubling you, and since when." className={`min-h-28 ${box}`} />
      </div>
      <div className="space-y-2">
        <Label htmlFor="medication">Medicine you are taking now (optional)</Label>
        <Textarea id="medication" rows={2} maxLength={MEDICATION_MAX} value={value.medication} onChange={(e) => set({ medication: e.target.value })}
                  placeholder="Name and dose, e.g. Amlodipine 5 mg, once a day" className={`min-h-20 ${box}`} />
      </div>
    </>
  )
}
