export default function Loading() {
  return (
    <div className="animate-pulse">
      <div className="grid grid-cols-3 gap-3 mb-4">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="bg-bg-secondary rounded-md h-20" />
        ))}
      </div>
      <div className="card">
        <div className="h-5 w-40 bg-bg-secondary rounded mb-4" />
        <div className="space-y-2">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="h-9 bg-bg-secondary/60 rounded" />
          ))}
        </div>
      </div>
    </div>
  )
}
