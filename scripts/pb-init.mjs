/**
 * Met PocketBase au niveau de scripts/pb-schema.mjs : crée ou ajoute ce qui manque, sans rien
 * retirer. Relançable sans risque. Une sauvegarde est faite sur le serveur avant tout changement.
 *
 *   npm run pb-init   à la main, avec PB_ADMIN_EMAIL et PB_ADMIN_PASSWORD dans .env
 *   npm run build     à chaque mise en ligne (--deploy), si ces deux variables existent là où
 *                     l'appli est construite. Un échec arrête la mise en ligne : l'ancienne version
 *                     reste en place, plutôt qu'une nouvelle dont les données ne seraient pas gardées.
 *
 * Revenir en arrière : /_/ > Settings > Backups > avant_maj_… > Restore. Cela remet aussi les données
 * de ce moment-là ; un champ ajouté en trop ne gêne pas, le plus simple est de le laisser.
 */

import PocketBase from 'pocketbase'
import { planChanges } from './pb-schema.mjs'

const PB_URL = process.env.PB_URL || 'https://api-migracount.aifedespaix.com/'
// Mêmes noms que sur le service PocketBase ; PB_EMAIL et PB_PASSWORD : anciens noms, pour un .env existant.
const EMAIL = process.env.PB_ADMIN_EMAIL || process.env.PB_EMAIL
const PASSWORD = process.env.PB_ADMIN_PASSWORD || process.env.PB_PASSWORD
const deploying = process.argv.includes('--deploy')

async function backup(pb) {
  const stamp = new Date().toISOString().replace(/\D/g, '').slice(0, 14)
  const name = `avant_maj_${stamp}.zip`
  await pb.backups.create(name)
  console.log(`✓ Sauvegarde ${name}`)
}

async function main() {
  const pb = new PocketBase(PB_URL)
  await pb.collection('_superusers').authWithPassword(EMAIL, PASSWORD)

  const collections = await pb.collections.getFullList()
  const steps = planChanges(collections)
  if (!steps.length) {
    console.log('✓ PocketBase est déjà à jour')
    return
  }
  // Première installation : il n'y a encore rien à sauvegarder.
  if (collections.some((c) => c.name === 'migraines')) await backup(pb)
  for (const { label, create, update, data } of steps) {
    if (create) await pb.collections.create(create)
    else await pb.collections.update(update, data)
    console.log(`✓ PocketBase : ${label}`)
  }
  const left = planChanges(await pb.collections.getFullList())
  if (left.length) throw new Error(`changements refusés par le serveur : ${left.map((s) => s.label).join(' ; ')}`)

  if (!deploying) {
    console.log(`
À régler une fois à la main dans ${PB_URL}_/ sur un nouveau serveur :
  · Collections > users > OAuth2 : activer Google (redirection : ${PB_URL}api/oauth2-redirect)
  · Settings > Application > Batch requests : activer`)
  }
}

if (!EMAIL || !PASSWORD) {
  console.log('· PocketBase non vérifié : PB_ADMIN_EMAIL et PB_ADMIN_PASSWORD ne sont pas définis ici')
  process.exit(deploying ? 0 : 1)
}

try {
  await main()
} catch (e) {
  const cause = e?.originalError?.cause?.code ?? e?.originalError?.message
  const why = e?.status === 400 ? 'e-mail ou mot de passe refusé, ou changement refusé' : e?.status ? `erreur ${e.status}` : 'serveur injoignable'
  console.error(`✗ PocketBase pas mis à jour (${why}) : ${e?.message ?? e}${cause ? ` [${cause}]` : ''}`)
  if (e?.response?.data) console.error(JSON.stringify(e.response.data))
  process.exit(1)
}
