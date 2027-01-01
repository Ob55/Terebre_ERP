// The quiz from the customer journey plan. `suggest` is for the care team only: product claims next to a
// condition are not shown to customers until the regulator has checked them (agreed decision 14).
export const GOALS = [
  { label: 'Lose weight', desc: 'With food, movement and support', suggest: ['Rebuild', 'Safi Renew'] },
  { label: 'Boost my energy', desc: 'Feel up to your day', suggest: ['Moto Spark', 'Shujaa'] },
  { label: 'Ease my joints', desc: 'Move with more comfort', suggest: ['Imara Move'] },
  { label: 'Balance my hormones', desc: 'Support for your monthly rhythm', suggest: ['Glow & Flow', 'Femme Comfort'] },
  { label: 'Manage my blood pressure', desc: 'Alongside your medicine', suggest: ['Amani Calm'] },
  { label: 'Manage my blood sugar', desc: 'Alongside your medicine', suggest: ['Mizani Balance'] },
  { label: 'Calm my eczema-prone skin', desc: 'Gentle care, with your doctor', suggest: ['Soothe & Glow'] },
  { label: 'Talk to a herbalist', desc: 'Not sure? Let’s chat', suggest: [] },
] as const
export const TALK = 'Talk to a herbalist'
export const CONTACT_BY = { call: 'Phone call', whatsapp: 'WhatsApp' } as const
export const CONTACT_TIMES = { morning: 'Morning, 9 to 12', midday: 'Midday, 12 to 2', afternoon: 'Afternoon, 2 to 5' } as const
export const suggestFor = (goals: string[]) => [...new Set(GOALS.filter((g) => goals.includes(g.label)).flatMap((g) => g.suggest as readonly string[]))]
export const CLINIC_FIRST = 'You told us about a warning sign, so please visit a clinic first. We will call you. You can also call us on +254 726 535597.'

// Goals picked before signing up. They stay in this browser tab only, and are removed once read.
const KEPT = 'terebra.goals'
export type PickedGoals = { goals: string[]; otherGoal: string }
export function keepGoals(g: PickedGoals) { try { sessionStorage.setItem(KEPT, JSON.stringify(g)) } catch {} }
export function takeGoals(): PickedGoals | null {
  try {
    const g = JSON.parse(sessionStorage.getItem(KEPT) ?? 'null') as Partial<PickedGoals> | null
    sessionStorage.removeItem(KEPT)
    const goals = GOALS.map((x) => x.label as string).filter((x) => Array.isArray(g?.goals) && g.goals.includes(x))
    const otherGoal = typeof g?.otherGoal === 'string' ? g.otherGoal.slice(0, 100) : ''
    return goals.length || otherGoal ? { goals, otherGoal } : null
  } catch { return null }
}
