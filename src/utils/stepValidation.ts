import type { MigraineDraft } from '../components/MigraineForm/draft'
import { isFollowed } from './evolution'
import { isEndUnknown, startedOverADayAgo } from './ongoing'
import type { StepKey } from '../components/MigraineForm/stepNav'

type Checked = Pick<MigraineDraft, 'date' | 'heureDebut' | 'heureFin' | 'zone'> & Partial<MigraineDraft>

/** Fin à compléter : inconnue, ou crise restée « en cours » depuis plus de 24 h. Une crise
 *  réellement en cours n'est pas une saisie incomplète. */
export function isEndMissing(m: Checked, now: Date = new Date()): boolean {
  return m.heureFin === null ? startedOverADayAgo(m, now) && !isFollowed({ intensite: 5, ...m }, now) : isEndUnknown(m)
}

/** Nombre d'informations utiles manquantes pour une étape. */
export function stepMissingCount(step: StepKey, draft: Checked, now: Date = new Date()): number {
  if (step === 'when') return isEndMissing(draft, now) ? 1 : 0
  if (step === 'zone') return draft.zone === null ? 1 : 0
  return 0
}
