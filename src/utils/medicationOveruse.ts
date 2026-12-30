import type { Migraine } from '../types/migraine'
import { moleculesOf } from '../lib/molecules'
import type { DateWindow } from './statsOverview'
import { intakeDate } from './migraineDays'

/** Repère de prudence, tous médicaments confondus : pas plus de 8 jours de prise par mois (Assurance maladie). */
export const MEDICATION_WATCH_DAYS = 8

/** Jours par mois, pendant plus de 3 mois, à partir desquels on parle de surconsommation (critères
 *  ICHD-3, repris par la Société française des céphalées en 2021). */
export const SIMPLE_LIMIT = 15
export const SPECIFIC_LIMIT = 10

export type CrisisMedKind = 'triptan' | 'ergot' | 'opioide' | 'association' | 'simple' | 'autre' | 'inconnu'

const SIMPLE = new Set(['paracetamol', 'ibuprofene', 'naproxene', 'ketoprofene', 'diclofenac', 'aspirine'])
const OPIOIDS = new Set(['codeine', 'tramadol', 'opium'])
const ERGOTS = new Set(['ergotamine', 'dihydroergotamine'])
/** S'ajoutent à un antalgique pour en faire une association, sans être des antalgiques. */
const ADJUVANTS = new Set(['cafeine'])

export const KIND_LABELS: Record<CrisisMedKind, string> = {
  triptan: 'triptan',
  ergot: 'dérivé de l’ergot',
  opioide: 'opioïde',
  association: 'association d’antalgiques',
  simple: 'antalgique simple',
  autre: 'autre',
  inconnu: 'type non reconnu',
}

export function kindOfMed(nom: string): CrisisMedKind {
  const molecules = moleculesOf(nom)
  if (!molecules.length) return 'inconnu'
  if (molecules.some((m) => m.endsWith('triptan'))) return 'triptan'
  if (molecules.some((m) => ERGOTS.has(m))) return 'ergot'
  const analgesics = molecules.filter((m) => SIMPLE.has(m) || OPIOIDS.has(m) || ADJUVANTS.has(m))
  if (analgesics.length > 1) return 'association'
  if (molecules.some((m) => OPIOIDS.has(m))) return 'opioide'
  if (molecules.some((m) => SIMPLE.has(m))) return 'simple'
  return 'autre'
}

/** Repère mensuel d'un médicament. Null quand il n'en existe pas, ou que le médicament n'est pas reconnu. */
export function monthlyLimit(kind: CrisisMedKind): number | null {
  if (kind === 'simple') return SIMPLE_LIMIT
  return kind === 'autre' || kind === 'inconnu' ? null : SPECIFIC_LIMIT
}

/**
 * Jours de prise à comparer à un repère commun : 15 s'il n'y a que des antalgiques simples, 10 dès
 * qu'un autre type s'y ajoute. Les médicaments sans repère (contre la nausée, par exemple) ne
 * comptent pas ; un médicament non reconnu compte, avec le repère le plus prudent.
 */
export function overuseSummary(migraines: Migraine[], window: DateWindow): { days: number; limit: number } {
  const dates = new Set<string>()
  let limit = SIMPLE_LIMIT
  for (const m of migraines) {
    for (const p of m.medocs) {
      const kind = kindOfMed(p.nom)
      const date = intakeDate(m, p)
      if (kind === 'autre' || date < window.start || date > window.end) continue
      dates.add(date)
      if (kind !== 'simple') limit = SPECIFIC_LIMIT
    }
  }
  return { days: dates.size, limit }
}
