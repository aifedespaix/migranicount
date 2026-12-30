import { getJSON, setJSON } from './storage'
import type { CatalogTag, MedocFavori, MedocPris } from '../types/migraine'
import type { CatalogType } from '../types/sync'

const HISTORY_KEY = 'fusionsCatalogue'
const MAX_HISTORY = 50

/** Une fusion faite sur cet appareil, avec de quoi séparer à nouveau les éléments. */
export interface MergeRecord {
  id: string
  type: CatalogType
  mergedAt: string
  /** L'élément gardé, avant et après la fusion. */
  before: MedocFavori | CatalogTag
  after: MedocFavori | CatalogTag
  /** L'élément gardé n'était plus au catalogue : la fusion l'y a remis. */
  created: boolean
  /** Éléments remplacés. `inCatalog` est faux pour ceux qui ne figuraient plus que dans des crises. */
  removed: { item: MedocFavori | CatalogTag; inCatalog: boolean }[]
  /** Pour chaque crise modifiée, ce qu'elle contenait des éléments concernés. */
  tags: Record<string, CatalogTag[]>
  prises: Record<string, MedocPris[]>
}

export function listMergeRecords(): MergeRecord[] {
  return getJSON<MergeRecord[]>(HISTORY_KEY, [])
}

export function addMergeRecord(record: MergeRecord): void {
  setJSON(HISTORY_KEY, [record, ...listMergeRecords()].slice(0, MAX_HISTORY))
}

export function dropMergeRecord(id: string): void {
  setJSON(HISTORY_KEY, listMergeRecords().filter((r) => r.id !== id))
}
