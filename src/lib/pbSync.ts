import type { MedocFavori, Migraine, CatalogTag, Evolution } from '../types/migraine'
import type { Tombstone, TombstoneEntityType } from '../types/sync'
import type { RecordModel } from 'pocketbase'
import { pb } from './pocketbase'
import { errorStatus, isNotUnique } from './pbErrors'

/** Premier enregistrement correspondant, ou null s'il n'existe pas. Toute autre erreur (réseau,
 *  session…) est propagée : la prendre pour une absence ferait perdre l'opération. */
export async function findFirst(collection: string, filter: string): Promise<RecordModel | null> {
  try {
    return await pb.collection(collection).getFirstListItem(filter)
  } catch (err) {
    if (errorStatus(err) === 404) return null
    throw err
  }
}

const time = (iso: unknown): number => new Date((iso as string) || 0).getTime() || 0

function avorteeToStr(v: boolean | 'probable'): string {
  if (v === 'probable') return 'probable'
  return v ? 'true' : 'false'
}

function strToAvortee(s: string): boolean | 'probable' {
  if (s === 'probable') return 'probable'
  return s === 'true'
}

/** Champs facultatifs d'une crise, réunis dans la seule colonne JSON `details` : en ajouter un ne
 *  demande pas de toucher au serveur. */
export function detailsOf(m: Migraine): Record<string, unknown> {
  return {
    ...m.autresDetails,
    ...(m.intensiteParDefaut ? { intensiteParDefaut: true } : {}),
    ...(typeof m.activitesArretees === 'boolean' ? { activitesArretees: m.activitesArretees } : {}),
    ...(m.dateFin ? { dateFin: m.dateFin } : {}),
    ...(m.evolution ? { evolution: m.evolution } : {}),
  }
}

function isEvolution(v: unknown): v is Evolution {
  const e = v as Evolution | null
  return !!e && typeof e === 'object' && !!e.intensites && typeof e.intensites === 'object' && !!e.symptomes && typeof e.symptomes === 'object'
}

function detailsToFields(details: Record<string, unknown>): Partial<Migraine> {
  const { intensiteParDefaut, activitesArretees, dateFin, evolution, ...autres } = details
  return {
    ...(intensiteParDefaut === true ? { intensiteParDefaut: true } : {}),
    ...(typeof activitesArretees === 'boolean' ? { activitesArretees } : {}),
    ...(typeof dateFin === 'string' ? { dateFin } : {}),
    ...(isEvolution(evolution) ? { evolution } : {}),
    ...(Object.keys(autres).length ? { autresDetails: autres } : {}),
  }
}

/** `details` d'un enregistrement, ou null si le serveur ne l'a pas (colonne absente ou jamais remplie). */
export function remoteDetails(r: Record<string, unknown>): Record<string, unknown> | null {
  const d = r['details']
  return d && typeof d === 'object' && !Array.isArray(d) ? (d as Record<string, unknown>) : null
}

export function withDetails(m: Migraine, details: Record<string, unknown>): Migraine {
  const { intensiteParDefaut: _i, activitesArretees: _a, dateFin: _d, evolution: _e, autresDetails: _x, ...rest } = m
  return { ...rest, ...detailsToFields(details) }
}

export function migraineToRemote(m: Migraine) {
  return {
    localId: m.id,
    userId: pb.authStore.record!.id,
    date: m.date,
    heureDebut: m.heureDebut,
    heureFin: m.heureFin ?? null,
    medocs: m.medocs,
    intensite: m.intensite,
    avortee: avorteeToStr(m.avortee),
    symptomes: m.symptomes,
    zone: m.zone ?? null,
    declencheurs: m.declencheurs,
    notes: m.notes ?? null,
    details: detailsOf(m),
    localUpdatedAt: m.updatedAt,
  }
}

/** `local` : la même crise sur cet appareil. Ses détails sont gardés si le serveur n'en a pas. */
export function remoteToMigraine(r: Record<string, unknown>, local?: Migraine): Migraine {
  const m: Migraine = {
    id: r['localId'] as string,
    date: r['date'] as string,
    heureDebut: r['heureDebut'] as string,
    heureFin: (r['heureFin'] as string) || null,
    medocs: (r['medocs'] as Migraine['medocs']) || [],
    intensite: r['intensite'] as number,
    avortee: strToAvortee(r['avortee'] as string),
    symptomes: (r['symptomes'] as CatalogTag[]) || [],
    zone: (r['zone'] as Migraine['zone']) || null,
    declencheurs: (r['declencheurs'] as CatalogTag[]) || [],
    notes: (r['notes'] as string) || undefined,
    createdAt: r['created'] as string,
    updatedAt: (r['localUpdatedAt'] as string) || (r['created'] as string),
  }
  return withDetails(m, remoteDetails(r) ?? (local ? detailsOf(local) : {}))
}

export async function pushMigraine(m: Migraine): Promise<void> {
  if (!pb.authStore.isValid) return
  const payload = migraineToRemote(m)
  const existing = await findFirst('migraines', `localId="${m.id}"`)
  if (!existing) {
    await pb.collection('migraines').create(payload)
    return
  }
  // Un envoi resté en attente ne doit pas écraser une modification plus récente d'un autre appareil.
  if (time(existing['localUpdatedAt']) > time(m.updatedAt)) return
  await pb.collection('migraines').update(existing['id'] as string, payload)
}

/**
 * Supprime l'enregistrement distant et crée son tombstone, si possible en une seule transaction
 * (pb.createBatch). Si le serveur n'autorise pas les batchs, le tombstone part en premier : en cas
 * de coupure entre les deux, la prochaine fusion termine la suppression.
 */
async function deleteWithTombstone(collection: string, tombstone: Tombstone): Promise<void> {
  if (!pb.authStore.isValid) return
  const userId = pb.authStore.record!.id
  const { entityType, entityId, deletedAt } = tombstone
  const [record, existingTombstone] = await Promise.all([
    findFirst(collection, `userId="${userId}" && localId="${entityId}"`),
    findFirst('tombstones', `userId="${userId}" && entityType="${entityType}" && entityId="${entityId}"`),
  ])
  if (record && !existingTombstone) {
    try {
      const batch = pb.createBatch()
      batch.collection(collection).delete(record.id)
      batch.collection('tombstones').create({ userId, entityType, entityId, deletedAt })
      await batch.send()
      return
    } catch (err) {
      if (errorStatus(err) !== 403) throw err
    }
  }
  await pushTombstone(tombstone)
  if (record) await pb.collection(collection).delete(record.id)
}

export function deleteMigraineAndTombstoneAtomic(_id: string, tombstone: Tombstone): Promise<void> {
  return deleteWithTombstone('migraines', tombstone)
}

export function medocToRemote(f: MedocFavori) {
  return {
    localId: f.id,
    nom: f.nom,
    description: f.description ?? null,
    usageCount: f.usageCount,
    posologieParJour: f.posologieParJour ?? null,
    intervalleHeures: f.intervalleHeures ?? null,
    isLongTermTreatment: f.isLongTermTreatment ?? null,
    treatmentPeriods: f.treatmentPeriods ?? null,
    sideEffects: f.sideEffects ?? null,
    expectedEffects: f.expectedEffects ?? null,
  }
}

export async function pushMedocFavori(f: MedocFavori): Promise<void> {
  if (!pb.authStore.isValid) return
  const userId = pb.authStore.record!.id
  const payload = { ...medocToRemote(f), userId }
  const existing = await findFirst('medocs_favoris', `userId="${userId}" && localId="${f.id}"`)
  if (!existing) {
    await pb.collection('medocs_favoris').create(payload)
    return
  }
  await pb.collection('medocs_favoris').update(existing.id, {
    ...payload,
    usageCount: Math.max(f.usageCount, (existing['usageCount'] as number) ?? 0),
  })
}

export function deleteMedocAndTombstoneAtomic(_id: string, tombstone: Tombstone): Promise<void> {
  return deleteWithTombstone('medocs_favoris', tombstone)
}

/** Enregistre la suppression côté serveur, en gardant la plus récente si elle y est déjà. */
export async function pushTombstone(t: Tombstone): Promise<void> {
  if (!pb.authStore.isValid) return
  const userId = pb.authStore.record!.id
  const { entityType, entityId, deletedAt } = t
  try {
    await pb.collection('tombstones').create({ userId, entityType, entityId, deletedAt })
  } catch (err) {
    if (!isNotUnique(err)) throw err
    const existing = await findFirst(
      'tombstones', `userId="${userId}" && entityType="${entityType}" && entityId="${entityId}"`,
    )
    if (existing && time(existing['deletedAt']) < time(deletedAt)) {
      await pb.collection('tombstones').update(existing.id, { deletedAt })
    }
  }
}

export async function deleteTombstoneRemote(entityType: TombstoneEntityType, entityId: string): Promise<void> {
  if (!pb.authStore.isValid) return
  const userId = pb.authStore.record!.id
  const existing = await findFirst(
    'tombstones', `userId="${userId}" && entityType="${entityType}" && entityId="${entityId}"`,
  )
  if (existing) await pb.collection('tombstones').delete(existing.id)
}

let prefsRecordId: string | null = null

export function clearPrefsCache(): void {
  prefsRecordId = null
}

export async function patchPreferences(patch: Record<string, unknown>): Promise<void> {
  if (!pb.authStore.isValid) return
  const userId = pb.authStore.record!.id
  const prefs = pb.collection('user_preferences')

  if (prefsRecordId) {
    try {
      await prefs.update(prefsRecordId, patch)
      return
    } catch (err) {
      if (errorStatus(err) !== 404) throw err
      prefsRecordId = null
    }
  }

  let existing = await findFirst('user_preferences', `userId="${userId}"`)
  if (!existing) {
    try {
      prefsRecordId = (await prefs.create({ userId, ...patch })).id
      return
    } catch (err) {
      if (!isNotUnique(err)) throw err
      // créées entre-temps par un autre appareil
      existing = await findFirst('user_preferences', `userId="${userId}"`)
      if (!existing) throw err
    }
  }
  prefsRecordId = existing.id
  await prefs.update(prefsRecordId, patch)
}
