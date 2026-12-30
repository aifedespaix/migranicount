export type CatalogType = 'medoc' | 'symptome' | 'declencheur'

/** `fusion-*` : l'élément n'est pas seulement supprimé, il est remplacé par un autre (voir lib/catalogMerges).
 *  Voyage avec les suppressions pour n'avoir rien à changer sur le serveur. */
export type TombstoneEntityType = 'migraine' | CatalogType | `fusion-${CatalogType}`

export interface Tombstone {
  entityType: TombstoneEntityType
  entityId: string
  deletedAt: string
}
