import { defaultMedications, type DefaultMedication } from '../data/defaultMedications'

/** Minuscules, sans accents ni ponctuation : « Élétriptan (Relpax) » → « eletriptan relpax ». */
export function plainName(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/œ/gi, 'oe')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

/** Marques et variantes d'écriture, avec ce que le médicament contient. Les noms « Molécule (Marque) »
 *  des médicaments proposés s'y ajoutent. */
const CONTENTS: Record<string, string[]> = {
  doliprane: ['paracetamol'], dafalgan: ['paracetamol'], efferalgan: ['paracetamol'], panadol: ['paracetamol'],
  advil: ['ibuprofene'], nurofen: ['ibuprofene'], nureflex: ['ibuprofene'], spedifen: ['ibuprofene'],
  antarene: ['ibuprofene'], brufen: ['ibuprofene'], ibuprofen: ['ibuprofene'],
  aleve: ['naproxene'], naprosyne: ['naproxene'], antalnox: ['naproxene'], naproxen: ['naproxene'],
  'acide acetylsalicylique': ['aspirine'], aspegic: ['aspirine'], aspirin: ['aspirine'],
  'bi profenid': ['ketoprofene'], toprec: ['ketoprofene'],
  maxaltlyo: ['rizatriptan'], zomigoro: ['zolmitriptan'], imiject: ['sumatriptan'], isimig: ['frovatriptan'],
  vogalib: ['metopimazine'], prokinyl: ['metoclopramide'],
  codeine: ['codeine'], cafeine: ['cafeine'], tramadol: ['tramadol'], opium: ['opium'], nefopam: ['nefopam'],
  acupan: ['nefopam'], ergotamine: ['ergotamine'], pizotifene: ['pizotifene'], sanmigran: ['pizotifene'],
  codoliprane: ['codeine', 'paracetamol'], lamaline: ['cafeine', 'opium', 'paracetamol'],
  izalgi: ['opium', 'paracetamol'], prontalgine: ['cafeine', 'codeine', 'paracetamol'],
  migralgine: ['cafeine', 'codeine', 'paracetamol'], ixprim: ['paracetamol', 'tramadol'], zaldiar: ['paracetamol', 'tramadol'],
}
const REFERENCES = new Map<string, DefaultMedication>()
for (const med of defaultMedications) {
  const [molecule, brand] = med.nom.split(' (').map(plainName)
  CONTENTS[molecule] = [molecule]
  if (brand) CONTENTS[brand] = [molecule]
  REFERENCES.set(molecule, med)
}

/** Molécules reconnues dans un nom, triées. Vide si le nom n'est pas connu. */
export function moleculesOf(nom: string): string[] {
  const text = ` ${plainName(nom)} `
  const found = new Set<string>()
  for (const [name, contents] of Object.entries(CONTENTS)) {
    if (text.includes(` ${name} `)) contents.forEach((c) => found.add(c))
  }
  return [...found].sort()
}

/** Informations officielles d'un médicament du catalogue, s'il contient une seule molécule connue. */
export function referenceFor(nom: string): DefaultMedication | undefined {
  const molecules = moleculesOf(nom)
  return molecules.length === 1 ? REFERENCES.get(molecules[0]) : undefined
}
