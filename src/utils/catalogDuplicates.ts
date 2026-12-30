import { moleculesOf, plainName } from '../lib/molecules'
import { pairKey } from '../storage/duplicatesRepository'
import type { CatalogType } from '../types/sync'

export interface CatalogEntry {
  id: string
  nom: string
  /** Fourni par l'appli : non modifiable, il est toujours gardé. */
  isDefault?: boolean
}

// ─── Doses ──────────────────────────────────────────────────────────────────

const DOSE = /(\d+(?:[.,]\d+)?|\bun)\s*(mg|milligrammes?|grammes?|gr|g|µg|mcg|microgrammes?|ml)(?![a-zà-ÿ])/gi
const BARE_DOSE = /\s(\d{2,4})\s*$/

/** Doses écrites dans un nom, en unités comparables : « 1 g » et « 1000 mg » donnent « 1000 mg ». */
export function dosesOf(nom: string): string[] {
  const out = [...nom.matchAll(DOSE)].map(([, value, unit]) => {
    const n = value.toLowerCase() === 'un' ? 1 : Number(value.replace(',', '.'))
    const u = unit.toLowerCase()
    if (u === 'ml') return `${n} ml`
    if (/^(µg|mcg|micro)/.test(u)) return `${n / 1000} mg`
    return u.startsWith('m') ? `${n} mg` : `${n * 1000} mg`
  })
  const bare = out.length ? null : BARE_DOSE.exec(nom)
  if (bare) out.push(`${Number(bare[1])} mg`)
  return [...new Set(out)].sort()
}

// ─── Comparaison des noms ───────────────────────────────────────────────────

const FORMS = /\b(comprimes?|cp|cpr|gelules?|sachets?|effervescente?s?|sprays?|lyoc|lyo|lp|orodispersibles?|suppositoires?|generique)\b/g
const SMALL_WORDS = new Set([
  'a', 'au', 'aux', 'd', 'de', 'des', 'du', 'en', 'l', 'la', 'le', 'les', 'ma', 'mal', 'mes', 'mon', 'un', 'une',
  'fort', 'forte', 'forts', 'fortes', 'gros', 'grosse', 'petit', 'petite', 'trop', 'beaucoup', 'grand', 'grande',
])
/** Façons différentes de nommer la même chose. La première forme de chaque ligne sert de référence. */
const SYNONYMS = [
  ['photophobie', 'sensibilite lumiere', 'gene lumiere'],
  ['phonophobie', 'sensibilite bruit', 'gene bruit'],
  ['osmophobie', 'sensibilite odeur', 'gene odeur'],
  ['nez qui coule', 'rhinorrhee', 'ecoulement nasal'],
  ['vomissement', 'vomi', 'vomir'],
  ['nausee', 'envie vomir', 'coeur'],
  ['vertige', 'tete qui tourne'],
  ['larmoiement', 'yeux qui pleurent', 'oeil qui pleure'],
  ['raideur nuque', 'nuque raide'],
  ['fourmillement', 'paresthesie', 'picotement'],
  ['fatigue', 'epuisement', 'asthenie'],
  ['chaleur', 'canicule'],
  ['regle', 'menstruation', 'cycle menstruel'],
  ['effort physique', 'sport'],
  ['deshydratation', 'manque eau'],
  ['manque sommeil', 'mauvaise nuit', 'dormi', 'insomnie'],
  ['cafeine', 'cafe'],
]
const SYNONYM_OF = new Map(SYNONYMS.flatMap((line) => line.map((s) => [s, line[0]] as const)))

function key(nom: string, type: CatalogType): string {
  let text = plainName(type === 'medoc' ? nom.replace(DOSE, ' ').replace(BARE_DOSE, ' ') : nom)
  if (type === 'medoc') text = text.replace(FORMS, ' ')
  const words = text
    .split(' ')
    .filter((w) => w && !SMALL_WORDS.has(w))
    .map((w) => (w.length > 3 && !/ss$/.test(w) ? w.replace(/[sx]$/, '') : w))
  const joined = words.join(' ')
  return type === 'medoc' ? joined : (SYNONYM_OF.get(joined) ?? joined)
}

function editDistance(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const next = [i]
    for (let j = 1; j <= b.length; j++) {
      next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
    }
    row = next
  }
  return row[b.length]
}

function isTypo(a: string, b: string): boolean {
  // « Vitamine B2 » et « Vitamine B12 » ne sont pas une faute de frappe.
  if (a.replace(/\D/g, '') !== b.replace(/\D/g, '')) return false
  const length = Math.min(a.length, b.length)
  return length >= 6 && editDistance(a, b) <= (length >= 9 ? 2 : 1)
}

function contains(a: string, b: string): boolean {
  const [short, long] = [a.split(' '), b.split(' ')].sort((x, y) => x.length - y.length)
  return short.length < long.length && short.every((w) => long.includes(w))
}

/** Pourquoi ces deux éléments semblent désigner la même chose, ou null. */
export function similarity(a: string, b: string, type: CatalogType): string | null {
  const [ka, kb] = [key(a, type), key(b, type)]
  if (!ka || !kb) return null
  if (type === 'medoc') {
    const [ma, mb] = [moleculesOf(a), moleculesOf(b)]
    // Deux médicaments connus : seule leur composition compte, pas la ressemblance des noms.
    if (ma.length && mb.length) {
      if (ma.join() !== mb.join()) return null
      return ka === kb ? 'même nom' : 'même molécule'
    }
  }
  if (ka === kb) return type !== 'medoc' && plainName(a) !== plainName(b) ? 'même sens' : 'même nom'
  if (isTypo(ka, kb)) return 'noms presque identiques'
  if (contains(ka, kb)) return 'noms proches'
  return null
}

export interface CatalogGroup<T extends CatalogEntry = CatalogEntry> {
  entries: T[]
  reason: string
}

/** Groupes d'éléments à fusionner, à proposer. Jamais deux éléments par défaut ensemble, ni deux
 *  éléments que l'utilisateur a déclarés différents. */
export function findCatalogDuplicates<T extends CatalogEntry>(
  entries: T[],
  type: CatalogType,
  distinctPairs: string[] = [],
): CatalogGroup<T>[] {
  const distinct = new Set(distinctPairs)
  let groups: CatalogGroup<T>[] = entries.map((e) => ({ entries: [e], reason: '' }))
  const canJoin = (a: T[], b: T[]) =>
    [...a, ...b].filter((e) => e.isDefault).length <= 1 &&
    a.every((x) => b.every((y) => !distinct.has(pairKey(x.id, y.id))))

  const pairs = entries.flatMap((a, i) =>
    entries.slice(i + 1).flatMap((b) => {
      const reason = similarity(a.nom, b.nom, type)
      return reason ? [{ a, b, reason }] : []
    }),
  )
  // Les ressemblances les plus sûres d'abord : elles décident à quel groupe un élément appartient.
  const order = ['même nom', 'même molécule', 'même sens', 'noms presque identiques', 'noms proches']
  pairs.sort((x, y) => order.indexOf(x.reason) - order.indexOf(y.reason))
  for (const { a, b, reason } of pairs) {
    const ga = groups.find((g) => g.entries.includes(a))!
    const gb = groups.find((g) => g.entries.includes(b))!
    if (ga === gb || !canJoin(ga.entries, gb.entries)) continue
    groups = groups.filter((g) => g !== gb)
    ga.entries.push(...gb.entries)
    ga.reason = reason // la moins sûre des ressemblances du groupe
  }
  return groups.filter((g) => g.entries.length > 1)
}
