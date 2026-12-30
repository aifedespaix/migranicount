import { pb } from '../lib/pocketbase'
import {
  remoteToMigraine, remoteDetails, withDetails, detailsOf, pushMigraine, medocToRemote, patchPreferences, pushTombstone,
  deleteTombstoneRemote, findFirst,
} from '../lib/pbSync'
import { errorStatus } from '../lib/pbErrors'
import { ensureSession, resetSession } from '../lib/session'
import { syncStatus, markSynced } from '../lib/syncStatus'
import { useMigrainesStore } from '../stores/migraines'
import { useMedocsFavorisStore } from '../stores/medocsFavoris'
import { useDeclencheursStore } from '../stores/declencheurs'
import { useSymptomesStore } from '../stores/symptomes'
import { useSettingsStore } from '../stores/settings'
import { useToastStore } from '../stores/toast'
import { useUnseenStore } from '../stores/unseen'
import { hasOpenOverlay, onTaskPage } from './useOverlay'
import {
  computeMigrainesDiff,
  computeCatalogueDiff,
  buildSyncMessage,
  sameMigraine,
  type MigrainesDiff,
  type CatalogueDiff,
} from '../lib/syncDiff'
import {
  listMigraines,
  listMedocsFavoris,
  listDeclencheursFavoris,
  listSymptomesCustom,
  listTombstones,
  addMedocFavoriWithDetails,
  clearTombstone,
  withMergesApplied,
  applyMerges,
  adoptDefaults,
} from '../storage/migraineRepository'
import { processOutbox, listOutbox } from '../lib/syncOutbox'
import { hasNewerPeriods, mergeTreatmentPeriods } from '../lib/periodMerge'
import { mergeCatalogTags, normalizeCatalogTags, normalizeNom } from '../lib/catalogTags'
import { DEFAULT_SYMPTOMES, DEFAULT_DECLENCHEURS } from '../data/defaultTags'
import { getJSON, setJSON } from '../storage/storage'
import type { Migraine, MedocFavori, TreatmentPeriod } from '../types/migraine'
import type { Tombstone, TombstoneEntityType } from '../types/sync'
import type { RecordModel } from 'pocketbase'

const SETTINGS_KEY = 'settings'
const DECLENCHEURS_KEY = 'declencheursFavoris'
const SYMPTOMES_KEY = 'symptomesCustom'
const TOMBSTONES_KEY = 'tombstones'
const MEDOCS_KEY = 'medocsFavoris'
const SYNCED_MEDOCS_KEY = 'syncedMedocs'
const UPLOAD_CONCURRENCY = 5

const time = (iso: unknown): number => new Date((iso as string) || 0).getTime() || 0

/** Envoie tous les éléments, quelques-uns à la fois. Un échec n'arrête pas les autres, mais il est
 *  toujours remonté : un envoi raté ne doit jamais passer pour réussi. */
async function uploadAll<T>(items: T[], upload: (item: T) => Promise<unknown>): Promise<void> {
  const queue = [...items]
  const errors: unknown[] = []
  await Promise.all(
    Array.from({ length: UPLOAD_CONCURRENCY }, async () => {
      for (let item = queue.shift(); item !== undefined; item = queue.shift()) {
        try {
          await upload(item)
        } catch (err) {
          errors.push(err)
        }
      }
    }),
  )
  if (errors.length > 0) throw errors[0]
}

/** Une crise modifiée ou récupérée après sa suppression l'emporte sur celle-ci. */
function isDeleted(id: string, updatedAt: number): boolean {
  const t = listTombstones().find((x) => x.entityType === 'migraine' && x.entityId === id)
  return t !== undefined && time(t.deletedAt) >= updatedAt
}

/** Fiche d'un médicament sous une forme comparable (PocketBase rend '' ou 0 pour un champ vide). */
function medocFingerprint(f: Record<string, unknown>): string {
  return JSON.stringify(
    ['nom', 'description', 'posologieParJour', 'intervalleHeures', 'isLongTermTreatment', 'sideEffects', 'expectedEffects']
      .map((k) => f[k] || null),
  )
}

function tombstonedIds(type: TombstoneEntityType): Set<string> {
  return new Set(listTombstones().filter((t) => t.entityType === type).map((t) => t.entityId))
}

let realtimeUnsubscribers: Array<() => void> = []
let diffAccumulator: {
  migrainesAdded: Migraine[]
  migrainesModified: Migraine[]
  migrainesRemoved: Migraine[]
  catalogueItems: string[]
} = { migrainesAdded: [], migrainesModified: [], migrainesRemoved: [], catalogueItems: [] }
let flushTimer: ReturnType<typeof setTimeout> | null = null
let mergeInFlight = false
let syncInFlight: Promise<void> | null = null
let realtimeStarting = false
let followUpTimer: ReturnType<typeof setTimeout> | null = null
const FOLLOW_UP_MS = 1500

/** Annonce ce qui vient d'un autre appareil. Une saisie ou une fenêtre ouverte n'est pas dérangée :
 *  la pastille du menu suffit. */
function announce(migrainesDiff: MigrainesDiff, catalogueDiff: CatalogueDiff): void {
  if (hasOpenOverlay() || onTaskPage()) return
  const message = buildSyncMessage(migrainesDiff.removed, catalogueDiff)
  if (message) useToastStore().add({ message, type: 'info', background: true })
}

function recordNews(diff: MigrainesDiff): void {
  const unseen = useUnseenStore()
  unseen.add(diff.added.map((m) => m.id), 'added')
  unseen.add(diff.modified.map((m) => m.id), 'modified')
  for (const m of diff.removed) unseen.forget(m.id)
}

function scheduleFlushToasts() {
  if (flushTimer) clearTimeout(flushTimer)
  flushTimer = setTimeout(() => {
    const migrainesDiff = {
      added: diffAccumulator.migrainesAdded,
      modified: diffAccumulator.migrainesModified,
      removed: diffAccumulator.migrainesRemoved,
    }
    const catalogueDiff = {
      total: diffAccumulator.catalogueItems.length,
      items: diffAccumulator.catalogueItems,
    }
    announce(migrainesDiff, catalogueDiff)
    diffAccumulator = { migrainesAdded: [], migrainesModified: [], migrainesRemoved: [], catalogueItems: [] }
    flushTimer = null
  }, 300)
}

interface MergeResult {
  failedSteps: string[]
  /** Au moins un échec vient du réseau, pas d'un refus du serveur. */
  unreachable: boolean
}

function remoteMedocDetails(r: RecordModel): Omit<MedocFavori, 'id' | 'usageCount'> {
  return {
    nom: r['nom'] as string,
    description: (r['description'] as string) || undefined,
    posologieParJour: (r['posologieParJour'] as number) || undefined,
    intervalleHeures: (r['intervalleHeures'] as number) || undefined,
    isLongTermTreatment: (r['isLongTermTreatment'] as boolean) || undefined,
    sideEffects: (r['sideEffects'] as string) || undefined,
    expectedEffects: (r['expectedEffects'] as string) || undefined,
  }
}

export function useSync() {
  const MERGE_STEP_LABELS = {
    tombstones: 'suppressions',
    migraines: 'migraines',
    medocs: 'médicaments favoris',
    preferences: 'préférences',
  } as const

  async function _runMergeStep(
    step: keyof typeof MERGE_STEP_LABELS,
    fn: () => Promise<void>,
    result: MergeResult,
  ): Promise<void> {
    try {
      await fn()
    } catch (err) {
      console.error(`Sync: échec de la fusion (${step})`, err)
      result.failedSteps.push(MERGE_STEP_LABELS[step])
      if (errorStatus(err) === 0) result.unreachable = true
    }
  }

  async function _mergeAndAnnounce(userId: string): Promise<MergeResult> {
    const result: MergeResult = { failedSteps: [], unreachable: false }
    if (mergeInFlight) return result
    mergeInFlight = true
    try {
      const beforeMedocs = listMedocsFavoris()
      const beforeDecl = listDeclencheursFavoris()
      const beforeSympt = listSymptomesCustom()

      let migrainesDiff: MigrainesDiff = { added: [], modified: [], removed: [] }

      // Chaque étape est isolée : l'échec de l'une (ex. collection distante absente)
      // ne doit pas empêcher les autres de se synchroniser.
      await _runMergeStep('tombstones', () => _mergeTombstones(userId), result)
      await Promise.all([
        _runMergeStep('migraines', () => _mergeMigraines(userId, (diff) => {
          migrainesDiff = diff
          // Première synchronisation de l'appareil : tout arrive d'un coup, rien n'est une nouveauté.
          if (syncStatus.lastSyncedAt) recordNews(diff)
        }), result),
        _runMergeStep('medocs', () => _mergeMedocs(userId), result),
        _runMergeStep('preferences', () => _mergePreferences(userId), result),
      ])

      useMigrainesStore().refresh()
      useMedocsFavorisStore().refresh()
      useDeclencheursStore().refresh()
      useSymptomesStore().refresh()

      const afterMedocs = listMedocsFavoris()
      const afterDecl = listDeclencheursFavoris()
      const afterSympt = listSymptomesCustom()

      const catalogueDiff = computeCatalogueDiff(
        beforeMedocs, afterMedocs,
        beforeDecl, afterDecl,
        beforeSympt, afterSympt,
      )
      announce(migrainesDiff, catalogueDiff)
      // Un échec se voit dans le bandeau et sur Profil (syncStatus), pas dans un message en plus.
      return result
    } finally {
      mergeInFlight = false
    }
  }

  async function mergeOnLogin(): Promise<void> {
    if (!pb.authStore.isValid) return
    await _mergeAndAnnounce(pb.authStore.record!.id)
  }

  /**
   * Synchronisation complète : session, envois en attente, fusion, puis contrôle du nombre de crises
   * présentes sur le serveur. `syncStatus` n'indique « à jour » que si tout a réussi.
   */
  function syncNow(): Promise<void> {
    syncInFlight ??= _syncNow().finally(() => {
      syncInFlight = null
    })
    return syncInFlight
  }

  async function _syncNow(): Promise<void> {
    if (!pb.authStore.record) return
    if (navigator.onLine === false) {
      syncStatus.phase = 'offline'
      return
    }
    // Pendant un nouvel essai, l'échec reste affiché tant que rien n'a réussi.
    if (syncStatus.phase !== 'error') syncStatus.phase = 'syncing'
    try {
      if (!(await ensureSession())) {
        syncStatus.phase = 'idle'
        return
      }
      const userId = pb.authStore.record.id
      await processOutbox()
      const { failedSteps, unreachable } = await _mergeAndAnnounce(userId)
      if (failedSteps.length > 0) {
        syncStatus.phase = unreachable ? 'offline' : 'error'
        resetSession() // la cause est peut-être une session révoquée : la revérifier au prochain essai
        return
      }
      const { totalItems } = await pb.collection('migraines').getList(1, 1, { filter: `userId="${userId}"` })
      if (!pb.authStore.record) return // déconnexion pendant la synchronisation
      if (totalItems < listMigraines().length || listOutbox().length > 0) {
        syncStatus.phase = 'error'
        return
      }
      markSynced(totalItems)
    } catch (err) {
      console.error('Sync: échec', err)
      syncStatus.phase = errorStatus(err) === 0 ? 'offline' : 'error'
      return
    }
    // Le temps réel est un confort : son échec ne remet pas en cause ce qui vient d'être synchronisé.
    startRealtimeSync().catch((err) => console.error('Sync: temps réel indisponible', err))
  }

  /**
   * Contrôle léger : compare le nombre de crises et la dernière modification avec le serveur, et ne
   * lance une synchronisation que s'ils diffèrent. Prend le relais quand le temps réel est coupé.
   */
  async function checkForChanges(): Promise<void> {
    if (syncStatus.phase !== 'synced' || listOutbox().length > 0 || !pb.authStore.isValid) return
    const userId = pb.authStore.record!.id
    let page
    try {
      page = await pb.collection('migraines').getList(1, 1, {
        filter: `userId="${userId}"`,
        sort: '-localUpdatedAt',
        fields: 'localUpdatedAt',
      })
    } catch {
      return // la synchronisation périodique signalera la panne si elle dure
    }
    const local = listMigraines()
    const latest = Math.max(0, ...local.map((m) => time(m.updatedAt)))
    if (page.totalItems !== local.length || time(page.items[0]?.['localUpdatedAt']) !== latest) await syncNow()
  }

  /** Synchronisation complète un peu plus tard, une seule pour une rafale de changements. */
  function scheduleFollowUpSync(): void {
    if (followUpTimer) clearTimeout(followUpTimer)
    followUpTimer = setTimeout(() => {
      followUpTimer = null
      void syncNow()
    }, FOLLOW_UP_MS)
  }

  /** Fusionne les tombstones AVANT tout le reste : sans ça, un merge ne peut pas distinguer
   *  "jamais synchronisé" de "supprimé ailleurs pendant l'offline", et ressuscite les suppressions. */
  async function _mergeTombstones(userId: string): Promise<void> {
    const remote: RecordModel[] = await pb.collection('tombstones').getFullList({
      filter: `userId="${userId}"`,
    })
    const local = listTombstones()

    const map = new Map<string, Tombstone>()
    for (const t of local) map.set(`${t.entityType}:${t.entityId}`, t)
    for (const r of remote) {
      const key = `${r['entityType']}:${r['entityId']}`
      const known = map.get(key)
      if (!known || time(known.deletedAt) < time(r['deletedAt'])) {
        map.set(key, {
          entityType: r['entityType'] as TombstoneEntityType,
          entityId: r['entityId'] as string,
          deletedAt: r['deletedAt'] as string,
        })
      }
    }
    setJSON(TOMBSTONES_KEY, Array.from(map.values()))

    const remoteDates = new Map(remote.map((r) => [`${r['entityType']}:${r['entityId']}`, time(r['deletedAt'])]))
    const toUpload = local.filter((t) => {
      const remoteDate = remoteDates.get(`${t.entityType}:${t.entityId}`)
      return remoteDate === undefined || remoteDate < time(t.deletedAt)
    })
    // Avant de comparer les crises : celles de l'appareil et du serveur doivent parler des mêmes éléments.
    applyMerges()
    await uploadAll(toUpload, pushTombstone)
  }

  /** `onMerged` reçoit ce que le serveur a apporté, sans ce qui a pu être saisi ici pendant la fusion. */
  async function _mergeMigraines(userId: string, onMerged: (diff: MigrainesDiff) => void): Promise<void> {
    const remoteMigraines: RecordModel[] = await pb.collection('migraines').getFullList({
      filter: `userId="${userId}"`,
    })

    const localMigraines = listMigraines()
    const localMap = new Map(localMigraines.map((m) => [m.id, m]))
    const remoteMap = new Map(remoteMigraines.map((r) => [r['localId'] as string, r]))
    const deletedIds = tombstonedIds('migraine')

    const allLocalIds = new Set([...localMap.keys(), ...remoteMap.keys()])
    const mergedLocally: Migraine[] = []
    const toUpload: Migraine[] = []
    const toDelete: string[] = []
    const toUndelete: string[] = []

    for (const localId of allLocalIds) {
      const local = localMap.get(localId)
      const remote = remoteMap.get(localId)

      if (deletedIds.has(localId)) {
        if (isDeleted(localId, Math.max(time(local?.updatedAt), time(remote?.['localUpdatedAt'])))) {
          // supprimée quelque part : jamais résurrectée, et on nettoie la copie distante orpheline
          if (remote) toDelete.push(remote['id'] as string)
          continue
        }
        toUndelete.push(localId)
      }

      if (local && remote) {
        const localDate = new Date(local.updatedAt).getTime()
        const remoteDate = new Date((remote['localUpdatedAt'] as string) || 0).getTime()
        const details = remoteDetails(remote)
        if (localDate === remoteDate) {
          // Même version, mais reçue avant que l'appli ou le serveur connaisse `details` : compléter
          // le côté à qui il manque.
          mergedLocally.push(details ? withDetails(local, details) : local)
          if (!details && 'details' in remote && Object.keys(detailsOf(local)).length) toUpload.push(local)
          continue
        }
        const winner = localDate > remoteDate ? local : withMergesApplied(remoteToMigraine(remote, local))
        mergedLocally.push(winner)
        if (localDate > remoteDate) toUpload.push(winner)
      } else if (local && !remote) {
        mergedLocally.push(local)
        toUpload.push(local)
      } else if (!local && remote) {
        mergedLocally.push(withMergesApplied(remoteToMigraine(remote)))
      }
    }

    setJSON('migraines', mergedLocally)
    onMerged(computeMigrainesDiff(localMigraines, mergedLocally))

    for (const id of toUndelete) clearTombstone('migraine', id)

    const results = await Promise.allSettled([
      uploadAll(toUpload, pushMigraine),
      uploadAll(toDelete, (id) => pb.collection('migraines').delete(id)),
      uploadAll(toUndelete, (id) => deleteTombstoneRemote('migraine', id)),
    ])
    const failed = results.find((r) => r.status === 'rejected')
    if (failed) throw failed.reason
  }

  async function _mergeMedocs(userId: string): Promise<void> {
    const remoteMedocs: RecordModel[] = await pb.collection('medocs_favoris').getFullList({
      filter: `userId="${userId}"`,
    })
    const localMedocs = listMedocsFavoris()

    const localMap = new Map(localMedocs.map((f) => [f.id, f]))
    const remoteMap = new Map(remoteMedocs.map((r) => [r['localId'] as string, r]))
    const deletedIds = tombstonedIds('medoc')

    const allIds = new Set([...localMap.keys(), ...remoteMap.keys()])
    const toUpload: MedocFavori[] = []
    const toDelete: string[] = []
    const toAdd: RecordModel[] = []
    // Dernière version commune à l'appareil et au serveur : elle indique lequel des deux a changé.
    const synced = getJSON<Record<string, string>>(SYNCED_MEDOCS_KEY, {})

    for (const id of allIds) {
      const local = localMap.get(id)
      const remote = remoteMap.get(id)

      if (deletedIds.has(id)) {
        if (remote) toDelete.push(remote.id)
        continue
      }

      if (local && remote) {
        const localPrint = medocFingerprint({ ...local })
        const remotePrint = medocFingerprint(remote)
        const changedElsewhere = localPrint !== remotePrint && synced[id] === localPrint
        const merged: MedocFavori = {
          ...local,
          ...(changedElsewhere ? remoteMedocDetails(remote) : {}),
          usageCount: Math.max(local.usageCount, (remote['usageCount'] as number) ?? 0),
        }
        const remotePeriods = (remote['treatmentPeriods'] as TreatmentPeriod[] | null) ?? []
        const mergedPeriods = mergeTreatmentPeriods(local.treatmentPeriods ?? [], remotePeriods)
        if (local.treatmentPeriods || mergedPeriods.length > 0) merged.treatmentPeriods = mergedPeriods
        localMap.set(id, merged)

        const sameAsRemote =
          medocFingerprint({ ...merged }) === remotePrint &&
          merged.usageCount === ((remote['usageCount'] as number) ?? 0) &&
          JSON.stringify(mergedPeriods) === JSON.stringify(remotePeriods)
        if (sameAsRemote) synced[id] = remotePrint
        else toUpload.push(merged)
      } else if (local) {
        toUpload.push(local)
      } else if (remote) {
        toAdd.push(remote)
        synced[id] = medocFingerprint(remote)
      }
    }

    setJSON(MEDOCS_KEY, localMedocs.map((f) => localMap.get(f.id) ?? f))
    for (const remote of toAdd) {
      addMedocFavoriWithDetails({
        ...remoteMedocDetails(remote),
        id: remote['localId'] as string,
        usageCount: (remote['usageCount'] as number) ?? 0,
        treatmentPeriods: (remote['treatmentPeriods'] as TreatmentPeriod[] | null) ?? undefined,
      })
    }

    const results = await Promise.allSettled([
      uploadAll(toUpload, async (f) => {
        const remote = remoteMap.get(f.id)
        const payload = { ...medocToRemote(f), userId }
        if (remote) await pb.collection('medocs_favoris').update(remote.id, payload)
        else await pb.collection('medocs_favoris').create(payload)
        synced[f.id] = medocFingerprint({ ...f })
      }),
      uploadAll(toDelete, (id) => pb.collection('medocs_favoris').delete(id)),
    ])
    setJSON(SYNCED_MEDOCS_KEY, synced)
    const failed = results.find((r) => r.status === 'rejected')
    if (failed) throw failed.reason
  }

  async function _mergePreferences(userId: string): Promise<void> {
    const remotePrefs = await findFirst('user_preferences', `userId="${userId}"`)

    if (remotePrefs) {
      adoptDefaults('declencheur', normalizeCatalogTags(remotePrefs['declencheursFavoris']))
      adoptDefaults('symptome', normalizeCatalogTags(remotePrefs['symptomesCustom']))
    }
    adoptDefaults('declencheur', listDeclencheursFavoris())
    adoptDefaults('symptome', listSymptomesCustom())
    applyMerges()

    const localDeclencheurs = listDeclencheursFavoris()
    const localSymptomes = listSymptomesCustom()
    const localSettings = getJSON<{ theme: string; dyslexicFont: string }>(SETTINGS_KEY, {
      theme: 'auto',
      dyslexicFont: 'none',
    })

    if (!remotePrefs) {
      await patchPreferences({
        declencheursFavoris: localDeclencheurs,
        symptomesCustom: localSymptomes,
        theme: localSettings.theme,
        dyslexicFont: localSettings.dyslexicFont,
      })
      return
    }

    const deletedDeclIds = tombstonedIds('declencheur')
    const deletedSymptIds = tombstonedIds('symptome')
    // normalizeCatalogTags absorbe l'ancien format distant (strings, entrées sans id/nom)
    // et mergeCatalogTags dédoublonne par nom : sans ça, chaque appareil ayant minté ses
    // propres ids à la migration v4 crée des doublons à chaque merge.
    const remoteDeclencheurs = normalizeCatalogTags(remotePrefs['declencheursFavoris'])
      .filter((d) => !deletedDeclIds.has(d.id))
    const remoteSymptomes = normalizeCatalogTags(remotePrefs['symptomesCustom'])
      .filter((s) => !deletedSymptIds.has(s.id))

    const mergedDeclencheurs = mergeCatalogTags(localDeclencheurs, remoteDeclencheurs, DEFAULT_DECLENCHEURS)
      .filter((d) => !deletedDeclIds.has(d.id))
    const mergedSymptomes = mergeCatalogTags(localSymptomes, remoteSymptomes, DEFAULT_SYMPTOMES)
      .filter((s) => !deletedSymptIds.has(s.id))
    const mergedTheme = (remotePrefs['theme'] as string) || localSettings.theme
    const mergedFont = (remotePrefs['dyslexicFont'] as string) || localSettings.dyslexicFont

    setJSON(SETTINGS_KEY, { theme: mergedTheme, dyslexicFont: mergedFont })
    setJSON(DECLENCHEURS_KEY, mergedDeclencheurs)
    setJSON(SYMPTOMES_KEY, mergedSymptomes)

    const settings = useSettingsStore()
    settings.applyFromSync(
      mergedTheme as Parameters<typeof settings.setTheme>[0],
      mergedFont as Parameters<typeof settings.setDyslexicFont>[0],
    )

    await patchPreferences({
      declencheursFavoris: mergedDeclencheurs,
      symptomesCustom: mergedSymptomes,
      theme: mergedTheme,
      dyslexicFont: mergedFont,
    })
  }

  async function startRealtimeSync(): Promise<void> {
    if (!pb.authStore.isValid || realtimeStarting || realtimeUnsubscribers.length > 0) return
    realtimeStarting = true
    try {
      await _subscribeAll()
    } catch (err) {
      stopRealtimeSync()
      throw err
    } finally {
      realtimeStarting = false
    }
  }

  async function _subscribeAll(): Promise<void> {
    const userId = pb.authStore.record!.id
    const migrainesStore = useMigrainesStore()
    const medocsStore = useMedocsFavorisStore()
    const declStore = useDeclencheursStore()
    const symptStore = useSymptomesStore()
    const unseen = useUnseenStore()

    // Migraines
    realtimeUnsubscribers.push(await pb.collection('migraines').subscribe('*', (e) => {
      if ((e.record['userId'] as string) !== userId) return
      if (e.action === 'create' || e.action === 'update') {
        const record = e.record as unknown as Record<string, unknown>
        const incoming = withMergesApplied(
          remoteToMigraine(record, migrainesStore.getById(record['localId'] as string)),
        )
        if (isDeleted(incoming.id, time(incoming.updatedAt))) return
        clearTombstone('migraine', incoming.id)
        const existing = migrainesStore.getById(incoming.id)
        if (!existing || new Date(incoming.updatedAt) > new Date(existing.updatedAt)) {
          const all = listMigraines()
          const idx = all.findIndex((m) => m.id === incoming.id)
          const isNew = idx < 0
          if (existing && sameMigraine(existing, incoming)) {
            all[idx] = incoming
            setJSON('migraines', all)
            migrainesStore.refresh()
            return
          }
          if (isNew) {
            all.push(incoming)
            diffAccumulator.migrainesAdded.push(incoming)
          } else {
            all[idx] = incoming
            // Une saisie en cours ailleurs s'enregistre à chaque étape : ne l'annoncer qu'une fois.
            if (!unseen.kindOf(incoming.id)) diffAccumulator.migrainesModified.push(incoming)
          }
          unseen.add([incoming.id], isNew ? 'added' : 'modified')
          setJSON('migraines', all)
          migrainesStore.refresh()
          scheduleFlushToasts()
        }
      } else if (e.action === 'delete') {
        const localId = e.record['localId'] as string
        const removed = listMigraines().find((m) => m.id === localId)
        if (removed) diffAccumulator.migrainesRemoved.push(removed)
        unseen.forget(localId)
        setJSON('migraines', listMigraines().filter((m) => m.id !== localId))
        migrainesStore.refresh()
        scheduleFlushToasts()
      }
    }))

    // Médocs favoris
    realtimeUnsubscribers.push(await pb.collection('medocs_favoris').subscribe('*', (e) => {
      if ((e.record['userId'] as string) !== userId) return
      if (e.action === 'create' || e.action === 'update') {
        const id = e.record['localId'] as string
        if (tombstonedIds('medoc').has(id)) return
        const nom = e.record['nom'] as string
        const existing = listMedocsFavoris().find((f) => f.id === id)
        if (!existing) {
          addMedocFavoriWithDetails({
            id,
            nom,
            description: (e.record['description'] as string) ?? undefined,
            posologieParJour: (e.record['posologieParJour'] as number) ?? undefined,
            intervalleHeures: (e.record['intervalleHeures'] as number) ?? undefined,
            isLongTermTreatment: (e.record['isLongTermTreatment'] as boolean) ?? undefined,
            treatmentPeriods: (e.record['treatmentPeriods'] as any) ?? undefined,
            sideEffects: (e.record['sideEffects'] as string) ?? undefined,
            expectedEffects: (e.record['expectedEffects'] as string) ?? undefined,
          })
          diffAccumulator.catalogueItems.push(`${nom} ajouté au catalogue`)
          medocsStore.refresh()
          scheduleFlushToasts()
        } else if (
          medocFingerprint({ ...existing }) !== medocFingerprint(e.record) ||
          existing.usageCount < ((e.record['usageCount'] as number) ?? 0) ||
          hasNewerPeriods(existing.treatmentPeriods, e.record['treatmentPeriods'] as TreatmentPeriod[] | null)
        ) {
          scheduleFollowUpSync() // la fusion complète sait lequel des deux appareils a raison
        }
      }
    }))

    // Préférences (déclencheurs + symptômes)
    realtimeUnsubscribers.push(await pb.collection('user_preferences').subscribe('*', (e) => {
      if ((e.record['userId'] as string) !== userId) return
      adoptDefaults('declencheur', normalizeCatalogTags(e.record['declencheursFavoris']))
      adoptDefaults('symptome', normalizeCatalogTags(e.record['symptomesCustom']))
      applyMerges()
      const deletedDeclIds = tombstonedIds('declencheur')
      const deletedSymptIds = tombstonedIds('symptome')
      const remoteDeclencheurs = normalizeCatalogTags(e.record['declencheursFavoris'])
        .filter((d) => !deletedDeclIds.has(d.id))
      const remoteSymptomes = normalizeCatalogTags(e.record['symptomesCustom'])
        .filter((s) => !deletedSymptIds.has(s.id))

      const localDecl = listDeclencheursFavoris()
      const localSympt = listSymptomesCustom()
      const localDeclIds = new Set(localDecl.map((d) => d.id))
      const localSymptIds = new Set(localSympt.map((s) => s.id))
      // Dédoublonnage par nom en plus de l'id : un même tag peut exister sous un autre id
      // sur l'autre appareil (ids mintés indépendamment à la migration v4).
      const localDeclNoms = new Set([...DEFAULT_DECLENCHEURS, ...localDecl].map((d) => normalizeNom(d.nom)))
      const localSymptNoms = new Set([...DEFAULT_SYMPTOMES, ...localSympt].map((s) => normalizeNom(s.nom)))

      const mergedDecl = [...localDecl]
      for (const d of remoteDeclencheurs) {
        if (!localDeclIds.has(d.id) && !localDeclNoms.has(normalizeNom(d.nom))) {
          mergedDecl.push(d)
          localDeclNoms.add(normalizeNom(d.nom))
          diffAccumulator.catalogueItems.push(`Déclencheur « ${d.nom} » ajouté`)
        }
      }
      const mergedSympt = [...localSympt]
      for (const s of remoteSymptomes) {
        if (!localSymptIds.has(s.id) && !localSymptNoms.has(normalizeNom(s.nom))) {
          mergedSympt.push(s)
          localSymptNoms.add(normalizeNom(s.nom))
          diffAccumulator.catalogueItems.push(`Symptôme « ${s.nom} » ajouté`)
        }
      }
      if (mergedDecl.length !== localDecl.length) setJSON(DECLENCHEURS_KEY, mergedDecl)
      if (mergedSympt.length !== localSympt.length) setJSON(SYMPTOMES_KEY, mergedSympt)

      declStore.refresh()
      symptStore.refresh()
      if (diffAccumulator.catalogueItems.length > 0) scheduleFlushToasts()
    }))

    // Tombstones : propage immédiatement une suppression faite sur un autre appareil,
    // sans attendre le prochain merge complet au login/reconnexion.
    realtimeUnsubscribers.push(await pb.collection('tombstones').subscribe('*', (e) => {
      if ((e.record['userId'] as string) !== userId) return
      const entityType = e.record['entityType'] as TombstoneEntityType
      const entityId = e.record['entityId'] as string
      const deletedAt = e.record['deletedAt'] as string
      if (e.action === 'delete') {
        // suppression annulée sur un autre appareil
        clearTombstone(entityType, entityId)
        return
      }

      if (entityType === 'migraine') {
        const local = listMigraines().find((m) => m.id === entityId)
        if (local && time(local.updatedAt) > time(deletedAt)) return
      }
      clearTombstone(entityType, entityId)
      setJSON(TOMBSTONES_KEY, [...listTombstones(), { entityType, entityId, deletedAt }])

      if (entityType === 'migraine') {
        setJSON('migraines', listMigraines().filter((m) => m.id !== entityId))
        unseen.forget(entityId)
        migrainesStore.refresh()
      } else if (entityType === 'medoc') {
        setJSON('medocsFavoris', listMedocsFavoris().filter((f) => f.id !== entityId))
        medocsStore.refresh()
      } else if (entityType === 'declencheur') {
        setJSON(DECLENCHEURS_KEY, listDeclencheursFavoris().filter((d) => d.id !== entityId))
        declStore.refresh()
      } else if (entityType === 'symptome') {
        setJSON(SYMPTOMES_KEY, listSymptomesCustom().filter((s) => s.id !== entityId))
        symptStore.refresh()
      } else if (entityType.startsWith('fusion-')) {
        applyMerges()
        migrainesStore.refresh()
        medocsStore.refresh()
        declStore.refresh()
        symptStore.refresh()
      }
    }))

    // Abonné en dernier : ne se déclenche donc qu'aux reconnexions. Le serveur ne rejoue pas ce qui
    // s'est passé pendant la coupure.
    realtimeUnsubscribers.push(await pb.realtime.subscribe('PB_CONNECT', () => void syncNow()))
    // Ce qui est arrivé entre la fusion et l'abonnement.
    void checkForChanges()
  }

  function stopRealtimeSync(): void {
    realtimeUnsubscribers.forEach((fn) => fn())
    realtimeUnsubscribers = []
    if (flushTimer) {
      clearTimeout(flushTimer)
      flushTimer = null
    }
    if (followUpTimer) {
      clearTimeout(followUpTimer)
      followUpTimer = null
    }
    diffAccumulator = { migrainesAdded: [], migrainesModified: [], migrainesRemoved: [], catalogueItems: [] }
  }

  return { mergeOnLogin, syncNow, checkForChanges, startRealtimeSync, stopRealtimeSync }
}
