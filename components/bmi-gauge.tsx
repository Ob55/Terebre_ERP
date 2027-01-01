'use client'

const RANGES = [
  { label: 'Underweight', max: 18.5, color: 'bg-sky-400', text: 'text-sky-700' },
  { label: 'Normal', max: 25, color: 'bg-emerald-400', text: 'text-emerald-700' },
  { label: 'Overweight', max: 30, color: 'bg-amber-400', text: 'text-amber-700' },
  { label: 'Obese', max: 60, color: 'bg-rose-400', text: 'text-rose-700' },
] as const

const MIN = 12
const MAX = 45

export function BmiGauge({ bmi }: { bmi: number }) {
  const range = RANGES.find((r) => bmi < r.max) ?? RANGES[3]
  const pct = Math.min(Math.max(((bmi - MIN) / (MAX - MIN)) * 100, 2), 98)

  return (
    <div className="space-y-3">
      <div className="relative pt-5">
        <div
          className="absolute top-0 -translate-x-1/2 text-center"
          style={{ left: `${pct}%` }}
        >
          <span className={`text-xs font-bold ${range.text}`}>{bmi.toFixed(1)}</span>
          <div className={`mx-auto mt-0.5 size-2.5 rounded-full ${range.color} ring-2 ring-white`} />
        </div>

        <div className="flex h-2.5 overflow-hidden rounded-full">
          <div className="w-[20%] bg-sky-400" />
          <div className="w-[20%] bg-emerald-400" />
          <div className="w-[15%] bg-amber-400" />
          <div className="flex-1 bg-rose-400" />
        </div>
      </div>

      <div className="flex justify-between text-[10px] text-white/60">
        <span>Underweight</span>
        <span>Normal</span>
        <span>Overweight</span>
        <span>Obese</span>
      </div>

      <p className={`text-xs font-medium ${range.text}`}>{range.label}</p>
      <p className="text-[10px] text-white/50">
        General indicator only. Not a medical diagnosis. Talk to your doctor.
      </p>
    </div>
  )
}
