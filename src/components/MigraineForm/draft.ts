import { getJSON, setJSON } from '../../storage/storage'
import { getMigraine, withMergesApplied } from '../../storage/migraineRepository'
import { todayISO, nowHHmm } from '../../utils/date'
import type { Migraine } from '../../types/migraine'

export type MigraineDraft = Omit<Migraine, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }

const DRAFT_KEY = 'draft'
const DRAFT_STEP_KEY = 'draft-step'

export function emptyDraft(): MigraineDraft {
  return {
    date: todayISO(),
    heureDebut: nowHHmm(),
    heureFin: null,
    medocs: [],
    intensite: 5,
    intensiteParDefaut: true,
    avortee: false,
    symptomes: [],
    zone: null,
    declencheurs: [],
    notes: '',
  }
}

/** Saisie interrompue. Dès qu'elle est enregistrée, c'est la crise de la liste qui fait foi : elle a
 *  pu être corrigée ou terminée depuis. */
export function loadDraft(): MigraineDraft {
  const draft = getJSON<MigraineDraft>(DRAFT_KEY, emptyDraft())
  if (!draft.id) return withMergesApplied(draft)
  return getMigraine(draft.id) ?? emptyDraft()
}

export function saveDraft(d: MigraineDraft): void {
  setJSON(DRAFT_KEY, d)
}

export function clearDraft(): void {
  localStorage.removeItem('migracount:draft')
  localStorage.removeItem('migracount:draft-step')
}

export function hasSavedDraft(): boolean {
  const draft = getJSON<MigraineDraft | null>(DRAFT_KEY, null)
  if (!draft) return false
  // Crise supprimée entre-temps : il n'y a plus rien à reprendre.
  return !draft.id || getMigraine(draft.id) !== undefined
}

export function saveDraftStep(index: number): void {
  setJSON(DRAFT_STEP_KEY, index)
}

export function loadDraftStep(): number {
  if (!hasSavedDraft()) return 0
  return getJSON<number>(DRAFT_STEP_KEY, 0)
}

export function canSaveDraft(d: MigraineDraft): boolean {
  return Boolean(d.date) && Boolean(d.heureDebut)
}
