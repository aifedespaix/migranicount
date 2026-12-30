// Un défaut ajouté ici prend la place de l'élément du même nom créé par l'utilisateur (adoptDefaults) :
// ajouter une version de schéma pour que les appareils déjà installés le fassent.
import type { CatalogTag } from '../types/migraine'

export const DEFAULT_SYMPTOMES: CatalogTag[] = [
  { id: 'default-nausee', nom: 'Nausée' },
  { id: 'default-vomissement', nom: 'Vomissement' },
  { id: 'default-aura', nom: 'Aura visuelle' },
  { id: 'default-photophobie', nom: 'Sensibilité à la lumière' },
  { id: 'default-phonophobie', nom: 'Sensibilité au bruit' },
  { id: 'default-osmophobie', nom: 'Sensibilité aux odeurs' },
  { id: 'default-symptome-fatigue', nom: 'Fatigue' },
  { id: 'default-nez-qui-coule', nom: 'Nez qui coule' },
  { id: 'default-larmoiement', nom: 'Larmoiement' },
  { id: 'default-vertiges', nom: 'Vertiges' },
  { id: 'default-raideur-nuque', nom: 'Raideur de la nuque' },
  { id: 'default-fourmillements', nom: 'Fourmillements' },
  { id: 'default-parler', nom: 'Difficulté à parler' },
  { id: 'default-concentration', nom: 'Difficulté à se concentrer' },
  { id: 'default-irritabilite', nom: 'Irritabilité' },
  { id: 'default-baillements', nom: 'Bâillements' },
  { id: 'default-fringale', nom: 'Fringale' },
]

export const DEFAULT_DECLENCHEURS: CatalogTag[] = [
  { id: 'default-stress', nom: 'Stress' },
  { id: 'default-sommeil', nom: 'Manque de sommeil' },
  { id: 'default-regles', nom: 'Règles' },
  { id: 'default-alcool', nom: 'Alcool' },
  { id: 'default-ecrans', nom: 'Écrans' },
  { id: 'default-meteo', nom: 'Météo' },
  { id: 'default-alimentation', nom: 'Alimentation' },
  { id: 'default-deshydratation', nom: 'Déshydratation' },
  { id: 'default-effort', nom: 'Effort physique' },
  { id: 'default-odeurs', nom: 'Odeurs fortes' },
  { id: 'default-chaleur', nom: 'Chaleur' },
  { id: 'default-emotion', nom: 'Émotion' },
  { id: 'default-anxiete-sociale', nom: 'Anxiété sociale' },
  { id: 'default-declencheur-fatigue', nom: 'Fatigue' },
  { id: 'default-lumiere', nom: 'Lumière vive' },
  { id: 'default-bruit', nom: 'Bruit' },
  { id: 'default-repas-saute', nom: 'Repas sauté' },
  { id: 'default-cafeine', nom: 'Caféine' },
  { id: 'default-exces-sommeil', nom: 'Excès de sommeil' },
  { id: 'default-voyage', nom: 'Voyage' },
  { id: 'default-cervicales', nom: 'Tension cervicale' },
]
