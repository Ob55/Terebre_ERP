'use client'

const RANGES = [
  { label: 'Underweight', max: 18.5, bg: 'bg-sky-400', pill: 'bg-sky-400/20 text-sky-300' },
  { label: 'Normal', max: 25, bg: 'bg-emerald-400', pill: 'bg-emerald-400/20 text-emerald-300' },
  { label: 'Overweight', max: 30, bg: 'bg-amber-400', pill: 'bg-amber-400/20 text-amber-300' },
  { label: 'Obese', max: 60, bg: 'bg-rose-400', pill: 'bg-rose-400/20 text-rose-300' },
] as const

const MIN = 14
const MAX = 42

export function BmiGauge({ bmi }: { bmi: number }) {
  const range = RANGES.find((r) => bmi < r.max) ?? RANGES[3]
  const pct = Math.min(Math.max(((bmi - MIN) / (MAX - MIN)) * 100, 2), 98)

  return (
    <div className="flex items-center gap-5">
      <span className="text-3xl font-semibold tabular-nums tracking-tight md:text-[44px] md:leading-none">{bmi.toFixed(1)}</span>
      <div className="min-w-0 flex-1 space-y-2">
        <div className="relative h-3 overflow-hidden rounded-full">
          <div className="absolute inset-0 flex">
            <div className="w-[16%] bg-sky-400/80" />
            <div className="w-[24%] bg-emerald-400/80" />
            <div className="w-[18%] bg-amber-400/80" />
            <div className="flex-1 bg-rose-400/80" />
          </div>
          <div
            className="absolute top-0 h-full w-1 -translate-x-1/2 rounded-full bg-white shadow-[0_0_4px_rgba(0,0,0,.4)]"
            style={{ left: `${pct}%` }}
          />
        </div>
        <div className="flex items-center justify-between">
          <span className={`inline-block rounded-full px-2 py-0.5 text-[11px] font-semibold ${range.pill}`}>{range.label}</span>
          <span className="text-[10px] text-white/40">Not a medical diagnosis</span>
        </div>
      </div>
    </div>
  )
}
