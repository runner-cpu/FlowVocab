export type SchedulerMode = 'fsrs' | 'classic'

export function readPreference(key: string): string | null {
  try { return window.localStorage.getItem(key) } catch { return null }
}

export function savePreference(key: string, value: string): void {
  // Preferences may be unavailable in private or quota-limited browser contexts.
  try { window.localStorage.setItem(key, value) } catch { /* Keep the in-memory preference. */ }
}

export function readSchedulerMode(): SchedulerMode {
  const stored = readPreference('flowvocab-scheduler')
  return stored === 'classic' ? 'classic' : 'fsrs'
}

export function saveSchedulerMode(mode: SchedulerMode): void {
  savePreference('flowvocab-scheduler', mode)
}

export function readLastBackupAt(): number | null {
  const raw = readPreference('flowvocab-last-backup-at')
  if (!raw) return null
  const ts = Number(raw)
  return Number.isFinite(ts) && ts > 0 ? ts : null
}

export function recordBackupTimestamp(now = Date.now()): void {
  savePreference('flowvocab-last-backup-at', String(now))
}
