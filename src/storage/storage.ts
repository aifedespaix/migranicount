const PREFIX = 'migracount:'

export function storageKey(key: string): string {
  return PREFIX + key
}

export function getJSON<T>(key: string, fallback: T): T {
  const raw = localStorage.getItem(storageKey(key))
  if (raw === null) return fallback
  try {
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}

export function setJSON<T>(key: string, value: T): void {
  localStorage.setItem(storageKey(key), JSON.stringify(value))
}
