import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { getJSON, setJSON } from '../storage/storage'

export type NewsKind = 'added' | 'modified'
type News = Record<string, NewsKind>

const UNSEEN_KEY = 'unseenMigraines'

/** Crises arrivées d'un autre appareil et pas encore affichées sur celui-ci. */
export const useUnseenStore = defineStore('unseen', () => {
  const unseen = ref<News>(getJSON<News>(UNSEEN_KEY, {}))
  /** Déjà affichées, mais encore signalées dans la liste jusqu'à ce qu'on la quitte. */
  const highlighted = ref<News>({})
  const count = computed(() => Object.keys(unseen.value).length)

  function write(next: News): void {
    unseen.value = next
    setJSON(UNSEEN_KEY, next)
  }

  function without(news: News, id: string): News {
    const { [id]: _removed, ...rest } = news
    return rest
  }

  function add(ids: string[], kind: NewsKind): void {
    if (ids.length === 0) return
    const next = { ...unseen.value }
    // Une crise jamais vue reste « nouvelle », même modifiée entre-temps.
    for (const id of ids) next[id] = kindOf(id) === 'added' ? 'added' : kind
    write(next)
  }

  /** La crise vient d'être affichée à l'écran. */
  function markSeen(id: string): void {
    if (!unseen.value[id]) return
    highlighted.value = { ...highlighted.value, [id]: unseen.value[id] }
    write(without(unseen.value, id))
  }

  /** La crise a disparu, ou vient d'être modifiée ici : elle n'est plus une nouveauté. */
  function forget(id: string): void {
    if (highlighted.value[id]) highlighted.value = without(highlighted.value, id)
    if (unseen.value[id]) write(without(unseen.value, id))
  }

  function kindOf(id: string): NewsKind | undefined {
    return unseen.value[id] ?? highlighted.value[id]
  }

  function clearHighlights(): void {
    highlighted.value = {}
  }

  function clear(): void {
    clearHighlights()
    write({})
  }

  /** Relit l'appareil : un autre onglet a pu recevoir ou afficher des nouveautés. */
  function refresh(): void {
    unseen.value = getJSON<News>(UNSEEN_KEY, {})
  }

  return { unseen, count, add, markSeen, forget, kindOf, clearHighlights, clear, refresh }
})
