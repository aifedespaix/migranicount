export function capitalizeFirstLetter(s: string): string {
  if (!s) return s
  return s.charAt(0).toUpperCase() + s.slice(1)
}

/** plural(1, 'crise') → "1 crise" ; plural(3, 'crise') → "3 crises" */
export function plural(count: number, singular: string, pluralForm = singular + 's'): string {
  return `${count} ${count > 1 ? pluralForm : singular}`
}
