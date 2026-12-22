import type { MigraineDraft } from '../components/MigraineForm/draft'
import { isEndUnknown, startedOverADayAgo } from './ongoing'

type Checked = Pick<MigraineDraft, 'date' | 'heureDebut' | 'heureFin' | 'zone'>

/** Fin à compléter : inconnue, ou crise restée « en cours » depuis plus de 24 h. Une crise
 *  réellement en cours n'est pas une saisie incomplète. */
export function isEndMissing(m: Checked, now: Date = new Date()): boolean {
  return m.heureFin === null ? startedOverADayAgo(m, now) : isEndUnknown(m)
}

/** Nombre d'informations utiles manquantes pour une étape (0 : Quand, 4 : Zone). */
export function stepMissingCount(stepIdx: number, draft: Checked, now: Date = new Date()): number {
  if (stepIdx === 0) return isEndMissing(draft, now) ? 1 : 0
  if (stepIdx === 4) return draft.zone === null ? 1 : 0
  return 0
}
