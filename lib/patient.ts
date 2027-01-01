import { age } from '@/lib/format'
import { isKenyanMobile } from '@/lib/phone'

export const GENDER_LABEL: Record<string, string> = {
  male: 'Male', female: 'Female', other: 'Other', prefer_not_to_say: 'Prefer not to say',
}
export const CONDITIONS = [
  'High blood pressure', 'Diabetes', 'Asthma', 'Arthritis or joint pain', 'Heart disease', 'Ulcers or acid reflux',
  'Kidney problem', 'Skin problem', 'Prostate problem', 'Migraine', 'Allergies', 'Pregnant or breastfeeding', 'Not sure',
]
export const FEELING_MAX = 2000, MEDICATION_MAX = 1000, OTHER_MAX = 100

export const REFERRAL_SOURCES = [
  'Friend or family', 'Doctor or practitioner', 'Social media', 'WhatsApp',
  'Online search', 'Event or market', 'Other',
] as const

export type PatientDetails = { full_name: string; phone: string; date_of_birth: string; gender: string; location: string }

// Used by the sign-up form and again on the server, which cannot trust the form.
export function checkDetails(d: PatientDetails): string | null {
  if (!d.full_name) return 'Enter your first and last name.'
  const parsed = /^\d{4}-\d{2}-\d{2}$/.test(d.date_of_birth) ? new Date(d.date_of_birth + 'T00:00:00Z') : null
  const years = parsed && !isNaN(parsed.getTime()) && parsed.toISOString().startsWith(d.date_of_birth) ? age(d.date_of_birth) : null
  if (years === null || years < 0 || years > 120) return 'Enter your correct date of birth.'
  if (!Object.hasOwn(GENDER_LABEL, d.gender)) return 'Choose your gender.'
  if (!isKenyanMobile(d.phone)) return 'Enter a Kenyan mobile number, e.g. 0712 345 678.'
  if (!d.location) return 'Enter your location.'
  return null
}

export type Health = { conditions: string[]; other: string; feeling: string; medication: string }
export const NO_HEALTH: Health = { conditions: [], other: '', feeling: '', medication: '' }

export function checkHealth(h: Health): string | null {
  if (!h.conditions.length && !h.other.trim()) return 'Choose your condition, or type it under "Other".'
  if (h.feeling.trim().length < 3) return 'Tell the doctor how you feel.'
  if (h.feeling.trim().length > FEELING_MAX || h.medication.trim().length > MEDICATION_MAX || h.other.trim().length > OTHER_MAX) return 'That is too long. Shorten it and try again.'
  return null
}

// What the browser sent, as a database row. Unknown conditions are dropped; anything unusual goes in "Other".
export function readHealth(v: unknown): { error: string } | { row: { conditions: string[]; feeling: string; medication: string | null } } {
  const o = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>
  const text = (x: unknown) => (typeof x === 'string' ? x.trim() : '')
  const picked = Array.isArray(o.conditions) ? o.conditions : []
  const h: Health = { conditions: CONDITIONS.filter((c) => picked.includes(c)), other: text(o.other), feeling: text(o.feeling), medication: text(o.medication) }
  const error = checkHealth(h)
  if (error) return { error }
  return { row: { conditions: h.other ? [...h.conditions, h.other] : h.conditions, feeling: h.feeling, medication: h.medication || null } }
}

export const DOSES = ['1x1', '1x2', '1x3', '1x4', '2x1', '2x2', '2x3']
/** "1x3" is how a doctor writes it: take 1, 3 times a day. */
export function doseText(dose: string) {
  const [take, times] = dose.split('x')
  return `Take ${take}, ${times === '1' ? 'once' : times === '2' ? 'twice' : `${times} times`} a day`
}
