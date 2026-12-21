import type { Slot } from '@/lib/lineup'
import { colorHex, LINEUP_ROLES, roleLabel, slotHasRole } from '@/lib/lineup'

export type PitchPlayer = { name: string; jersey: number | null; position: string; isCaptain: boolean }
type SquadOpt = { id: string; name: string; jersey: number | null; position: string }
export type DragItem = { kind: 'slot'; index: number } | { kind: 'bench'; playerId: string }

// Freigestelltes Foto-Trikot (public/jersey.png, transparenter Hintergrund).
// accent = Wechselfarbe → farbiger Chip/Halo hinter dem Trikot.
export function Jersey({
  label,
  accent,
  className = 'w-14 h-14',
}: {
  label: string | number
  accent: string | null
  className?: string
}) {
  return (
    <div className={`${className} relative select-none`}>
      {accent && (
        <div
          className="absolute rounded-2xl"
          style={{
            inset: '7%',
            background: accent,
            opacity: 0.95,
            boxShadow: `0 0 0 2px ${accent}, 0 0 6px ${accent}`,
            printColorAdjust: 'exact',
            WebkitPrintColorAdjust: 'exact',
          }}
        />
      )}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/jersey.png"
        alt=""
        draggable={false}
        className="absolute inset-0 w-full h-full object-contain"
        style={{
          filter: 'drop-shadow(0 1px 1.5px rgba(0,0,0,0.35))',
          printColorAdjust: 'exact',
          WebkitPrintColorAdjust: 'exact',
        }}
      />
      <span
        className="absolute inset-x-0 text-center font-bold leading-none"
        style={{
          top: '46%',
          transform: 'translateY(-50%)',
          fontSize: 14,
          color: '#1a1a18',
          textShadow:
            '0 0 2px rgba(255,255,255,0.95), 0 0 3px rgba(255,255,255,0.9)',
        }}
      >
        {label}
      </span>
    </div>
  )
}

export function LineupPitch({
  tpl,
  slots,
  players,
  colors = {},
  variant = 'feld',
  editable = false,
  squad = [],
  onAssign,
  onCycleColor,
  onRemove,
  onStartSlotDrag,
  onDropSlot,
  roles = {},
  onSetRole,
}: {
  tpl: Slot[]
  slots: (string | null)[]
  players: Record<string, PitchPlayer>
  colors?: Record<string, string>
  variant?: 'feld' | 'halle'
  editable?: boolean
  squad?: SquadOpt[]
  onAssign?: (i: number, pid: string) => void
  onCycleColor?: (playerId: string) => void
  onRemove?: (playerId: string) => void
  onStartSlotDrag?: (index: number) => void
  onDropSlot?: (index: number) => void
  roles?: Record<string, string>
  onSetRole?: (i: number, role: string) => void
}) {
  const TILT = 16
  return (
    <div style={{ perspective: '1100px' }}>
      <div
        className="lineup-pitch relative w-full max-w-[460px] mx-auto rounded-lg overflow-hidden border border-border-tertiary"
        style={{
          aspectRatio: '3 / 4',
          background:
            variant === 'halle'
              ? 'linear-gradient(#8accdd, #72bacd)'
              : 'linear-gradient(#1f7a5a, #14624a)',
          transform: `rotateX(${TILT}deg)`,
          transformOrigin: 'center 65%',
        }}
      >
        {/* Halle: dunkelblaue Wurfkreis-Fläche (D) an beiden Enden */}
        {variant === 'halle' && (
          <>
            <div
              className="absolute left-1/2 w-48 h-28 rounded-b-full"
              style={{ top: 12, transform: 'translateX(-50%)', background: '#3c6f9c' }}
            />
            <div
              className="absolute left-1/2 w-48 h-28 rounded-t-full"
              style={{ bottom: 12, transform: 'translateX(-50%)', background: '#3c6f9c' }}
            />
          </>
        )}
        <div className="absolute inset-3 border border-white/40 rounded-sm" />
        {/* Mittellinie (immer) */}
        <div className="absolute left-3 right-3 h-px bg-white/55" style={{ top: '50%' }} />
        {/* Feldhockey: zusätzliche 23-m-Viertellinien (in der Halle nicht) */}
        {variant === 'feld' && (
          <>
            <div className="absolute left-3 right-3 h-px bg-white/35" style={{ top: '25%' }} />
            <div className="absolute left-3 right-3 h-px bg-white/35" style={{ top: '75%' }} />
          </>
        )}
        {/* Schuss-/Wurfkreis (D) oben + gestrichelte Außenlinie */}
        <div
          className="absolute left-1/2 w-48 h-28 border-b-2 border-white/75 rounded-b-full"
          style={{ top: 12, transform: 'translateX(-50%)' }}
        />
        <div
          className="absolute left-1/2 w-56 h-32 border-b border-dashed border-white/55 rounded-b-full"
          style={{ top: 12, transform: 'translateX(-50%)' }}
        />
        {/* Schusskreis unten (eigenes Tor) */}
        <div
          className="absolute left-1/2 w-48 h-28 border-t-2 border-white/75 rounded-t-full"
          style={{ bottom: 12, transform: 'translateX(-50%)' }}
        />
        <div
          className="absolute left-1/2 w-56 h-32 border-t border-dashed border-white/55 rounded-t-full"
          style={{ bottom: 12, transform: 'translateX(-50%)' }}
        />
        {/* Tore */}
        <div className="absolute left-1/2 w-10 h-1.5 bg-white/80" style={{ top: 4, transform: 'translateX(-50%)' }} />
        <div className="absolute left-1/2 w-10 h-1.5 bg-white/80" style={{ bottom: 4, transform: 'translateX(-50%)' }} />

        {tpl.map((s, i) => {
          const id = slots[i]
          const p = id ? players[id] : null
          const accent = id ? colorHex(colors[id]) : null
          const canRole = slotHasRole(s.group)
          const role = canRole ? roles[String(i)] : undefined
          return (
            <div
              key={i}
              className="absolute flex flex-col items-center"
              style={{
                left: `${s.x}%`,
                top: `${s.y}%`,
                transform: `translate(-50%, -50%) rotateX(-${TILT}deg)`,
              }}
              onDragOver={editable ? (e) => e.preventDefault() : undefined}
              onDrop={editable ? () => onDropSlot?.(i) : undefined}
            >
              <div className="relative">
                <div
                  draggable={editable && !!id}
                  onDragStart={editable && id ? () => onStartSlotDrag?.(i) : undefined}
                  className={editable && id ? 'cursor-grab active:cursor-grabbing' : ''}
                >
                  <Jersey
                    label={p?.jersey ?? s.label}
                    accent={accent}
                    className="w-9 h-9 sm:w-14 sm:h-14"
                  />
                </div>
                {editable && id && (
                  <button
                    type="button"
                    title="Wechsel-Farbe"
                    onClick={() => onCycleColor?.(id)}
                    className="absolute -right-1.5 -top-1.5 w-5 h-5 rounded-full border-2 border-white shadow"
                    style={{ background: accent ?? 'rgba(255,255,255,0.7)' }}
                  />
                )}
                {editable && id && onRemove && (
                  <button
                    type="button"
                    title="Spielerin entfernen (krank/verletzt)"
                    onClick={() => onRemove(id)}
                    className="absolute -left-1.5 -top-1.5 w-5 h-5 rounded-full bg-danger text-white text-[11px] leading-none flex items-center justify-center border-2 border-white shadow opacity-60 hover:opacity-100 transition"
                  >
                    ×
                  </button>
                )}
              </div>

              {editable ? (
                <>
                  <select
                    className="mt-0.5 text-[10px] rounded bg-black/70 text-white px-1 py-0.5 max-w-[120px] outline-none"
                    value={id ?? ''}
                    onChange={(e) => onAssign?.(i, e.target.value)}
                  >
                    <option value="">— leer ({s.label})</option>
                    {squad.map((sp) => (
                      <option key={sp.id} value={sp.id}>
                        {sp.name}
                      </option>
                    ))}
                  </select>
                  {canRole && (
                    <select
                      title="Taktische Rolle"
                      className="mt-0.5 text-[10px] rounded bg-black/70 text-white px-1 py-0.5 max-w-[120px] outline-none"
                      value={role ?? ''}
                      onChange={(e) => onSetRole?.(i, e.target.value)}
                    >
                      <option value="">— Rolle</option>
                      {LINEUP_ROLES.map((r) => (
                        <option key={r.key} value={r.key}>
                          {r.label}
                        </option>
                      ))}
                    </select>
                  )}
                </>
              ) : (
                <>
                  <div
                    className="mt-0.5 px-1.5 py-0.5 rounded text-white text-[10px] leading-tight whitespace-nowrap max-w-[110px] truncate text-center"
                    style={{ background: 'rgba(0,0,0,0.55)' }}
                  >
                    {p ? p.name : '—'}
                    {p?.isCaptain && ' (C)'}
                    {s.group === 'GK' && ' (TW)'}
                  </div>
                  {role && (
                    <div
                      className="mt-0.5 px-1.5 py-0.5 rounded text-white text-[9px] font-medium leading-none"
                      style={{ background: 'rgba(0,0,0,0.7)' }}
                    >
                      {roleLabel(role)}
                    </div>
                  )}
                </>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
