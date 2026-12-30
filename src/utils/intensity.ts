export function intensityColor(score: number): string {
  const hue = 50 - (score / 10) * 50
  return `hsl(${hue}, 80%, 50%)`
}

export function intensityLabel(score: number): string {
  if (score <= 3) return 'Légère'
  if (score <= 6) return 'Modérée'
  if (score <= 8) return 'Forte'
  return 'Sévère'
}

/** Repère concret, pour noter d'une crise à l'autre sur la même échelle. */
export function intensityHint(score: number): string {
  if (score <= 3) return 'Je continue mes activités.'
  if (score <= 6) return 'Je ralentis, j’ai du mal à me concentrer.'
  if (score <= 8) return 'Je dois arrêter ce que je fais.'
  return 'Je ne peux plus rien faire, je dois m’allonger.'
}
