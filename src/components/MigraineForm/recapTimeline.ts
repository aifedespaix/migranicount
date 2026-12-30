import { durationMinutes, elapsedMinutes, isEndUnknown } from '../../utils/ongoing'
import { formatDuration } from '../../utils/date'
import type { MigraineDraft } from './draft'

export interface RecapTimeline {
  state: 'ended' | 'ongoing' | 'unknown'
  /** Ce qui s'écrit au milieu de la frise. */
  label: string
  /** La fin tombe le lendemain du début. */
  nextDay: boolean
  /** Position des prises sur la frise, de 0 à 100. Celles d'avant le début ou d'après la fin n'y sont pas. */
  marks: { id: string; at: number }[]
}

type Input = Pick<MigraineDraft, 'date' | 'heureDebut' | 'heureFin' | 'medocs'>

export function recapTimeline(m: Input, now: Date = new Date()): RecapTimeline {
  if (isEndUnknown(m)) return { state: 'unknown', label: 'Fin à renseigner', nextDay: false, marks: [] }
  const elapsed = elapsedMinutes(m, now)
  if (m.heureFin === null && elapsed >= 1440) return { state: 'ongoing', label: 'Fin à renseigner', nextDay: false, marks: [] }

  const total = m.heureFin === null ? elapsed : durationMinutes(m.heureDebut, m.heureFin)
  const marks = m.medocs
    .map((p) => ({ id: p.id, minutes: durationMinutes(m.heureDebut, p.heure) }))
    .filter((p) => total > 0 && p.minutes <= total)
    .map((p) => ({ id: p.id, at: Math.round((p.minutes / total) * 100) }))
  return {
    state: m.heureFin === null ? 'ongoing' : 'ended',
    label: m.heureFin === null && total === 0 ? 'Vient de commencer' : formatDuration(total),
    nextDay: m.heureFin !== null && m.heureFin < m.heureDebut,
    marks,
  }
}
