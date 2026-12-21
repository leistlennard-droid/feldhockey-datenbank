type Rating = {
  leadership?: number | null
  coachability?: number | null
  resilience?: number | null
  teamIntegration?: number | null
  workEthic?: number | null
  pressureResponse?: number | null
}

const fields: { key: keyof Rating; label: string }[] = [
  { key: 'leadership', label: 'Führungsverhalten' },
  { key: 'coachability', label: 'Coachability' },
  { key: 'resilience', label: 'Resilienz' },
  { key: 'teamIntegration', label: 'Teamintegration' },
  { key: 'workEthic', label: 'Trainingsfleiß' },
  { key: 'pressureResponse', label: 'Drucksituation' },
]

export function CharacterBars({ rating }: { rating: Rating }) {
  return (
    <div className="space-y-2.5">
      {fields.map((f) => {
        const v = rating[f.key]
        if (v == null) return null
        const pct = Math.min(100, Math.max(0, (v / 10) * 100))
        return (
          <div key={f.key}>
            <div className="flex justify-between text-xs">
              <span>{f.label}</span>
              <span className="font-medium">{v.toFixed(1)}</span>
            </div>
            <div className="h-1.5 bg-bg-secondary rounded mt-1 overflow-hidden">
              <div className="h-full bg-accent" style={{ width: `${pct}%` }}></div>
            </div>
          </div>
        )
      })}
    </div>
  )
}
