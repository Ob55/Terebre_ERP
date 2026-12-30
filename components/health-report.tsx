// One report from a patient: conditions, how they feel, and their medicine.
export function HealthReport({ report, clamp }: { report: { conditions: string[]; feeling: string; medication: string | null }; clamp?: boolean }) {
  return (
    <div className="space-y-3 text-sm">
      {report.conditions.length > 0 && (
        <ul className="flex flex-wrap gap-1.5">
          {report.conditions.map((c) => <li key={c} className="break-words rounded-full bg-[#7ED957]/15 px-2.5 py-1 text-xs font-medium text-[#3F7A22]">{c}</li>)}
        </ul>
      )}
      <div>
        <p className="text-xs text-muted-foreground">Feeling</p>
        <p className={`mt-0.5 whitespace-pre-wrap break-words ${clamp ? 'line-clamp-3' : ''}`}>{report.feeling}</p>
      </div>
      <div>
        <p className="text-xs text-muted-foreground">Medicine now</p>
        <p className={`mt-0.5 whitespace-pre-wrap break-words ${clamp ? 'line-clamp-2' : ''}`}>{report.medication ?? 'None given'}</p>
      </div>
    </div>
  )
}
