import { age } from '@/lib/format'
import { isKenyanMobile } from '@/lib/phone'

export const GENDER_LABEL: Record<string, string> = {
  male: 'Male', female: 'Female', other: 'Other', prefer_not_to_say: 'Prefer not to say',
}
export const CONDITION_MAX = 2000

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

export function checkCondition(text: string): string | null {
  if (text.trim().length < 3) return 'Describe your medical condition.'
  if (text.trim().length > CONDITION_MAX) return `Keep it under ${CONDITION_MAX} characters.`
  return null
}
