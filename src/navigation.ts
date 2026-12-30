import type { FunctionalComponent } from 'vue'
import { BarChart2, BookOpen, List, Settings, User } from 'lucide-vue-next'

export type TabName = 'settings' | 'catalogue' | 'stats' | 'liste' | 'profil'

export interface Tab {
  name: TabName
  label: string
  icon: FunctionalComponent
}

/** Pages du menu, dans l'ordre de la barre du bas. Le balayage entre pages suit cet ordre. */
export const TABS: Tab[] = [
  { name: 'settings', label: 'Réglages', icon: Settings },
  { name: 'catalogue', label: 'Catalogue', icon: BookOpen },
  { name: 'stats', label: 'Stats', icon: BarChart2 },
  { name: 'liste', label: 'Liste', icon: List },
  { name: 'profil', label: 'Profil', icon: User },
]

/** Sur PC, le menu se lit de haut en bas : la page principale vient en premier. */
export const SIDEBAR_MAIN: TabName[] = ['stats', 'liste', 'catalogue']
export const SIDEBAR_FOOT: TabName[] = ['settings', 'profil']

export function tabIndex(name: unknown): number {
  return TABS.findIndex((t) => t.name === name)
}

export function tabByName(name: TabName): Tab {
  return TABS[tabIndex(name)]
}
