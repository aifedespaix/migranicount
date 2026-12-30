/**
 * Ce que PocketBase doit contenir pour Migracount.
 *
 * Pour ajouter un champ : l'écrire ici, c'est tout. La mise en ligne suivante l'ajoute au serveur.
 * Un champ retiré d'ici n'est jamais supprimé du serveur, et un champ existant garde son type.
 */

const text = (name, options = {}) => ({ type: 'text', name, ...options })
const json = (name) => ({ type: 'json', name })
const number = (name, options = {}) => ({ type: 'number', name, ...options })
const required = { required: true }

/** Chacun ne voit et ne modifie que ses propres données. */
export const OWNER_RULE = '@request.auth.id = userId'

export const COLLECTIONS = [
  {
    name: 'migraines',
    fields: [
      text('userId', required),
      text('localId', required),
      text('date', required),
      text('heureDebut', required),
      text('heureFin'),
      json('medocs'),
      number('intensite', { required: true, min: 1, max: 10 }),
      text('avortee', required),
      json('symptomes'),
      text('zone'),
      json('declencheurs'),
      text('notes', { max: 500 }),
      text('localUpdatedAt', required),
      // Réunit les informations facultatives d'une crise : en ajouter une ne demande pas de nouveau champ.
      json('details'),
    ],
    indexes: ['CREATE UNIQUE INDEX idx_migraines_user_local ON migraines (userId, localId)'],
  },
  {
    name: 'medocs_favoris',
    fields: [
      text('userId', required),
      text('localId', required),
      text('nom', required),
      text('description'),
      // Pas « required » : PocketBase prend 0 pour une valeur vide, et refuserait un médicament jamais utilisé.
      number('usageCount', { min: 0 }),
      number('posologieParJour'),
      number('intervalleHeures'),
      { type: 'bool', name: 'isLongTermTreatment' },
      json('treatmentPeriods'),
      text('sideEffects', { max: 500 }),
      text('expectedEffects', { max: 500 }),
    ],
    indexes: ['CREATE UNIQUE INDEX idx_medocs_user_local ON medocs_favoris (userId, localId)'],
  },
  {
    name: 'user_preferences',
    fields: [
      text('userId', required),
      json('declencheursFavoris'),
      json('symptomesCustom'),
      text('theme'),
      text('dyslexicFont'),
    ],
    indexes: ['CREATE UNIQUE INDEX idx_user_prefs_user ON user_preferences (userId)'],
  },
  {
    name: 'tombstones',
    fields: [
      text('userId', required),
      text('entityType', required),
      text('entityId', required),
      text('deletedAt', required),
    ],
    indexes: ['CREATE UNIQUE INDEX idx_tombstones_user_entity ON tombstones (userId, entityType, entityId)'],
  },
]

/** Durée d'une session. L'appli la prolonge à chaque ouverture ; avec les 7 jours par défaut, deux
 *  semaines sans crise suffisaient à déconnecter l'appareil. */
const SESSION_SECONDS = 180 * 24 * 60 * 60
const DELETE_OWN_ACCOUNT = 'id = @request.auth.id'

/**
 * Compare le serveur à ce qui est attendu. Chaque étape ajoute ou assouplit, aucune ne retire.
 * `existing` : les collections du serveur. Résultat vide : rien à faire.
 */
export function planChanges(existing) {
  const steps = []
  for (const { name, fields, indexes } of COLLECTIONS) {
    const current = existing.find((c) => c.name === name)
    if (!current) {
      const rules = Object.fromEntries(
        ['listRule', 'viewRule', 'createRule', 'updateRule', 'deleteRule'].map((r) => [r, OWNER_RULE]),
      )
      steps.push({ label: `créer « ${name} »`, create: { name, type: 'base', ...rules, fields, indexes } })
      continue
    }
    const missing = fields.filter((f) => !current.fields.some((c) => c.name === f.name))
    const blocked = current.fields.some((f) => name === 'medocs_favoris' && f.name === 'usageCount' && f.required)
    if (!missing.length && !blocked) continue
    const label = [
      missing.length && `ajouter ${missing.map((f) => f.name).join(', ')} à « ${name} »`,
      blocked && `rendre usageCount facultatif dans « ${name} »`,
    ].filter(Boolean).join(' et ')
    const kept = blocked ? current.fields.map((f) => (f.name === 'usageCount' ? { ...f, required: false } : f)) : current.fields
    steps.push({ label, update: current.id, data: { fields: [...kept, ...missing] } })
  }

  const users = existing.find((c) => c.name === 'users')
  if (users) {
    const data = {}
    if (users.deleteRule !== DELETE_OWN_ACCOUNT) data.deleteRule = DELETE_OWN_ACCOUNT
    if ((users.authToken?.duration ?? 0) < SESSION_SECONDS) data.authToken = { duration: SESSION_SECONDS }
    if (Object.keys(data).length) steps.push({ label: `régler « users » (${Object.keys(data).join(', ')})`, update: users.id, data })
  }
  return steps
}
