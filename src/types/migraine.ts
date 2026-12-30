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
  /** Jours écoulés depuis la date de début, choisi pour une crise longue. Absent : déduit de l'heure. */
  jour?: number
  posologieParJour?: number
  intervalleHeures?: number
  soulagement?: Soulagement
  /** Nom noté au moment de la prise, si le médicament a depuis été fusionné avec un autre. */
  nomOrigine?: string
}

/** Suivi d'une crise dans le temps. Un moment est un numéro : 4 par jour (nuit, matin, après-midi, soir),
 *  compté depuis minuit le jour du début. Corriger la date de début ne décale donc rien. */
export interface Evolution {
  intensites: Record<string, number>
  /** Par id de symptôme, les moments où il était là. Un symptôme absent d'ici a duré toute la crise. */
  symptomes: Record<string, number[]>
  /** Moments notés pendant la crise, même sans intensité. */
  suivis?: number[]
}

export interface Migraine {
  id: string
  date: string
  heureDebut: string
  heureFin: string | null
  /** Date de fin, seulement pour une crise de plus de 24 h. Sans elle, la fin est dans les 24 h du début. */
  dateFin?: string
  medocs: MedocPris[]
  intensite: number
  /** L'intensité n'a pas été choisie, c'est la valeur préremplie : à écarter des moyennes. */
  intensiteParDefaut?: boolean
  /** La crise a obligé à arrêter ses activités. Null ou absent : pas répondu. */
  activitesArretees?: boolean | null
  /** `intensite` est alors la plus forte notée, et `symptomes` réunit tous ceux de la crise. */
  evolution?: Evolution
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
