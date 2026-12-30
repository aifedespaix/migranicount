import { referenceFor } from './molecules'
import { dosesOf } from '../utils/catalogDuplicates'
import type { DefaultMedication } from '../data/defaultMedications'
import type { MedocFavori } from '../types/migraine'

export const REFERENCE_FIELDS = ['description', 'posologieParJour', 'intervalleHeures', 'expectedEffects', 'sideEffects'] as const
export type ReferenceField = (typeof REFERENCE_FIELDS)[number]
export type ReferenceValues = Partial<Pick<MedocFavori, ReferenceField>>

/** Le nom annonce une autre dose, ou une forme à libération prolongée, que le document lu. */
export function otherDose(nom: string, med: DefaultMedication): boolean {
  const known = dosesOf(med.source?.nom ?? '')
  const prolonged = /\bLP\b/i
  return (
    (known.length > 0 && dosesOf(nom).some((d) => !known.includes(d))) ||
    (prolonged.test(nom) && !prolonged.test(med.source?.nom ?? ''))
  )
}

/** Ce que la notice permet de remplir pour ce nom. Rien si le médicament n'est pas reconnu.
 *  Pour une autre dose, tout ce qui en dépend est laissé de côté. */
export function referenceValues(nom: string): ReferenceValues {
  const med = referenceFor(nom)
  if (!med) return {}
  const { description, posologieParJour, intervalleHeures, expectedEffects, sideEffects } = med
  if (!otherDose(nom, med)) return { description, posologieParJour, intervalleHeures, expectedEffects, sideEffects }
  const general = description.split(/(?<=\.) /).filter((s) => !/\d\s?m?g\b/.test(s)).join(' ')
  return { description: general, expectedEffects, sideEffects }
}

/** Valeurs de la notice pour les seuls champs vides de cette fiche. */
export function missingValues(medoc: Pick<MedocFavori, 'nom'> & { [K in ReferenceField]?: unknown }): ReferenceValues {
  const known = referenceValues(medoc.nom)
  return Object.fromEntries(
    REFERENCE_FIELDS.filter((f) => known[f] && (medoc[f] === undefined || medoc[f] === null || String(medoc[f]).trim() === ''))
      .map((f) => [f, known[f]]),
  )
}
