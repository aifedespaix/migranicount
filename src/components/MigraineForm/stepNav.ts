export type StepKey = 'when' | 'evolution' | 'intensity' | 'medocs' | 'symptoms' | 'zone' | 'triggers' | 'notes' | 'recap'

/** Le suivi d'une crise longue remplace l'intensité et les symptômes : rien n'est demandé deux fois. */
export function formSteps(evolution: boolean): StepKey[] {
  return evolution
    ? ['when', 'evolution', 'medocs', 'zone', 'triggers', 'notes', 'recap']
    : ['when', 'intensity', 'medocs', 'symptoms', 'zone', 'triggers', 'notes', 'recap']
}

export function nextStepIndex(current: number, length: number): number {
  return current >= length - 1 ? current : current + 1
}

export function prevStepIndex(current: number, _length: number): number {
  return current <= 0 ? current : current - 1
}
