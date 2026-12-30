interface PbErrorShape {
  status?: number
  response?: { data?: Record<string, { code?: string } | undefined> }
}

export function errorStatus(err: unknown): number {
  return (err as PbErrorShape | null)?.status ?? 0
}

/** Le serveur a refusé l'enregistrement parce qu'il existe déjà (index unique). */
export function isNotUnique(err: unknown): boolean {
  if (errorStatus(err) !== 400) return false
  const data = (err as PbErrorShape).response?.data ?? {}
  return Object.values(data).some((field) => field?.code === 'validation_not_unique')
}
