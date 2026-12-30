export interface CatalogTag {
  id: string
  nom: string
}

export type Soulagement = 'oui' | 'partiel' | 'non'

export interface MedocPris {
  id: string
  medocId: string | null
  nom: string
  description?: string
  heure: string
  posologieParJour?: number
  intervalleHeures?: number
  soulagement?: Soulagement
  /** Nom noté au moment de la prise, si le médicament a depuis été fusionné avec un autre. */
  nomOrigine?: string
}

export interface Migraine {
  id: string
  date: string
  heureDebut: string
  heureFin: string | null
  medocs: MedocPris[]
  intensite: number
  /** L'intensité n'a pas été choisie, c'est la valeur préremplie : à écarter des moyennes. */
  intensiteParDefaut?: boolean
  /** La crise a obligé à arrêter ses activités. Null ou absent : pas répondu. */
  activitesArretees?: boolean | null
  avortee: boolean | 'probable'
  symptomes: CatalogTag[]
  /** @deprecated remplacé par symptomes */
  nausee?: boolean
  /** @deprecated remplacé par symptomes */
  vomissement?: boolean
  /** @deprecated remplacé par symptomes */
  aura?: boolean
  zone: 'gauche' | 'droite' | 'bilaterale' | 'nuque' | null
  declencheurs: CatalogTag[]
  notes?: string
  /** Clés de `details` venues du serveur que cette version ne connaît pas : renvoyées telles quelles. */
  autresDetails?: Record<string, unknown>
  createdAt: string
  updatedAt: string
}

export interface TreatmentPeriod {
  id: string
  startDate: string
  endDate: string | null
  updatedAt: string
}

export interface MedocFavori {
  id: string
  nom: string
  description?: string
  usageCount: number
  posologieParJour?: number
  intervalleHeures?: number
  isLongTermTreatment?: boolean
  treatmentPeriods?: TreatmentPeriod[]
  sideEffects?: string
  expectedEffects?: string
}
