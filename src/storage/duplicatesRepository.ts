import { getJSON, setJSON } from './storage'
import type { Migraine } from '../types/migraine'

const REMOVED_KEY = 'doublonsRetires'
const DISTINCT_KEY = 'crisesDistinctes'
const MAX_REMOVED = 100

/** Copies retirées lors d'un choix, gardées sur l'appareil pour pouvoir revenir dessus. */
export interface RemovedCopies {
  id: string
  removedAt: string
  copies: Migraine[]
}

export function listRemovedCopies(): RemovedCopies[] {
  return getJSON<RemovedCopies[]>(REMOVED_KEY, [])
}

export function addRemovedCopies(entry: RemovedCopies): void {
  setJSON(REMOVED_KEY, [entry, ...listRemovedCopies()].slice(0, MAX_REMOVED))
}

export function dropRemovedCopies(id: string): void {
  setJSON(REMOVED_KEY, listRemovedCopies().filter((e) => e.id !== id))
}

export function pairKey(a: string, b: string): string {
  return a < b ? `${a}|${b}` : `${b}|${a}`
}

function pairsOf(ids: string[]): string[] {
  return ids.flatMap((a, i) => ids.slice(i + 1).map((b) => pairKey(a, b)))
}

/** Paires de crises que l'utilisateur a déclarées différentes : elles ne sont plus signalées. */
export function listDistinctPairs(): string[] {
  return getJSON<string[]>(DISTINCT_KEY, [])
}

export function markDistinct(ids: string[]): void {
  setJSON(DISTINCT_KEY, [...new Set([...listDistinctPairs(), ...pairsOf(ids)])])
}

export function unmarkDistinct(ids: string[]): void {
  const pairs = new Set(pairsOf(ids))
  setJSON(DISTINCT_KEY, listDistinctPairs().filter((p) => !pairs.has(p)))
}
