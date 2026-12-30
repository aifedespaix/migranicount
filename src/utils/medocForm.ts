import type { MedocFavori } from '../types/migraine'

/** Fiche en cours de saisie. Un champ numérique vidé vaut '' et non undefined. */
export interface MedocForm {
  nom: string
  description: string
  posologieParJour: number | ''
  intervalleHeures: number | ''
  isLongTermTreatment: boolean
  expectedEffects: string
  sideEffects: string
}

export function toMedocForm(m: Partial<MedocFavori> & { nom: string }): MedocForm {
  return {
    nom: m.nom,
    description: m.description ?? '',
    posologieParJour: m.posologieParJour ?? '',
    intervalleHeures: m.intervalleHeures ?? '',
    isLongTermTreatment: m.isLongTermTreatment ?? false,
    expectedEffects: m.expectedEffects ?? '',
    sideEffects: m.sideEffects ?? '',
  }
}

/** Seuls les champs modifiés, pour ne pas écraser ce qu'un autre appareil a changé entre-temps. */
export function changedFields(before: MedocForm, after: MedocForm): Partial<MedocFavori> {
  const keys = Object.keys(after) as (keyof MedocForm)[]
  return Object.fromEntries(
    keys.filter((k) => before[k] !== after[k]).map((k) => [k, after[k] === '' ? undefined : after[k]]),
  )
}
