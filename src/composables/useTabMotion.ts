import { computed, reactive } from 'vue'

/**
 * Mouvement en cours entre deux pages du menu, partagé entre les pages et la barre du bas pour
 * qu'elles bougent ensemble, y compris sous le doigt.
 */
export const tabMotion = reactive({
  /** Page affichée au repos (index dans TABS), -1 hors du menu. */
  from: -1,
  /** Page qui arrive, null au repos ou au bord. */
  to: null as number | null,
  /** Côté d'où elle arrive : 1 par la droite, -1 par la gauche. */
  dir: 1,
  /** Déplacement en part d'écran, négatif vers la gauche. */
  offset: 0,
  /** Vrai quand le mouvement se termine tout seul, avec une transition CSS. */
  settling: false,
})

/** Position du repère de la barre, en nombre d'onglets. */
export const tabPosition = computed(() => {
  const { from, to, offset } = tabMotion
  return to === null ? from : from + (to - from) * Math.abs(offset)
})
