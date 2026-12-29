import { exportProgressBackup, importProgressBackup, type FlowVocabBackupV1 } from './backup'
import { decryptSyncPayload, encryptSyncPayload, isEncryptedEnvelope } from '../engine/cryptoSync'
import { readPreference, recordBackupTimestamp, savePreference } from './preferences'
import type { DailyStat, MistakeRecord, ModuleKey, Progress, Session, UserProfile, UserWord } from '../types'

export type SyncProvider = 'webdav' | 'gist'

export interface CloudSyncConfig {
  provider: SyncProvider
  webdavUrl: string
  webdavUsername: string
  webdavPassword: string
  gistToken: string
  gistId: string
  passphrase: string
}

export interface SyncResult {
  provider: SyncProvider
  direction: 'uploaded' | 'merged'
  mergedWords: number
  gistId?: string
  syncedAt: string
}

const SYNC_CONFIG_KEY = 'flowvocab-cloud-sync'
const GIST_FILENAME = 'flowvocab-sync.json'
const MODULES: ModuleKey[] = ['vocab', 'grammar', 'sentence', 'listening', 'writing', 'reading']

export const DEFAULT_SYNC_CONFIG: CloudSyncConfig = {
  provider: 'webdav',
  webdavUrl: '',
  webdavUsername: '',
  webdavPassword: '',
  gistToken: '',
  gistId: '',
  passphrase: ''
}

export function loadSyncConfig(): CloudSyncConfig {
  const raw = readPreference(SYNC_CONFIG_KEY)
  if (!raw) return { ...DEFAULT_SYNC_CONFIG }
  try {
    const parsed = JSON.parse(raw) as Partial<CloudSyncConfig>
    return {
      provider: parsed.provider === 'gist' ? 'gist' : 'webdav',
      webdavUrl: typeof parsed.webdavUrl === 'string' ? parsed.webdavUrl : '',
      webdavUsername: typeof parsed.webdavUsername === 'string' ? parsed.webdavUsername : '',
      webdavPassword: typeof parsed.webdavPassword === 'string' ? parsed.webdavPassword : '',
      gistToken: typeof parsed.gistToken === 'string' ? parsed.gistToken : '',
      gistId: typeof parsed.gistId === 'string' ? parsed.gistId : '',
      passphrase: typeof parsed.passphrase === 'string' ? parsed.passphrase : ''
    }
  } catch {
    return { ...DEFAULT_SYNC_CONFIG }
  }
}

export function saveSyncConfig(config: CloudSyncConfig): void {
  savePreference(SYNC_CONFIG_KEY, JSON.stringify(config))
}

function mergeUserWords(local: UserWord[], remote: UserWord[]): UserWord[] {
  const byWord = new Map<string, UserWord>()
  for (const item of [...local, ...remote]) {
    const existing = byWord.get(item.wordId)
    if (!existing) {
      byWord.set(item.wordId, item)
      continue
    }
    const existingTime = existing.lastReview ?? 0
    const candidateTime = item.lastReview ?? 0
    const newer = candidateTime > existingTime || (candidateTime === existingTime && item.total > existing.total) ? item : existing
    byWord.set(item.wordId, {
      ...newer,
      id: existing.id,
      correct: Math.max(existing.correct, item.correct),
      total: Math.max(existing.total, item.total)
    })
  }
  return [...byWord.values()]
}

function mergeDailyStats(local: DailyStat[], remote: DailyStat[]): DailyStat[] {
  const byDate = new Map<string, DailyStat>()
  for (const stat of [...local, ...remote]) {
    const existing = byDate.get(stat.date)
    if (!existing) {
      byDate.set(stat.date, { ...stat, modules: { ...stat.modules } })
      continue
    }
    const modules = { ...existing.modules }
    for (const key of MODULES) modules[key] = Math.max(existing.modules[key], stat.modules[key])
    byDate.set(stat.date, {
      date: stat.date,
      xp: Math.max(existing.xp, stat.xp),
      energy: Math.max(existing.energy, stat.energy),
      comboMax: Math.max(existing.comboMax, stat.comboMax),
      modules
    })
  }
  return [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date))
}

function mergeSessions(local: Session[], remote: Session[]): Session[] {
  const byId = new Map<number, Session>()
  for (const item of [...local, ...remote]) {
    if (!byId.has(item.id)) byId.set(item.id, item)
  }
  return [...byId.values()].sort((a, b) => a.id - b.id).slice(-500)
}

function mergeMistakes(local: MistakeRecord[] = [], remote: MistakeRecord[] = []): MistakeRecord[] {
  const byId = new Map<string, MistakeRecord>()
  for (const item of [...local, ...remote]) {
    const existing = byId.get(item.id)
    if (!existing || item.lastAt > existing.lastAt) {
      byId.set(item.id, existing ? { ...item, count: Math.max(existing.count, item.count), firstAt: Math.min(existing.firstAt, item.firstAt) } : item)
    }
  }
  return [...byId.values()].sort((a, b) => (b.lastAt - a.lastAt) || a.id.localeCompare(b.id)).slice(0, 80)
}

function mergeProgress(local: Progress, remote: Progress): Progress {
  const skillTree: Record<string, boolean> = { ...local.skillTree }
  for (const [k, v] of Object.entries(remote.skillTree)) skillTree[k] = Boolean(skillTree[k] || v)
  const narrative: Record<string, string> = { ...remote.narrative, ...local.narrative }
  const completedSentenceIds = [...new Set([...(local.completedSentenceIds ?? []), ...(remote.completedSentenceIds ?? [])])]
  const completedListeningIds = [...new Set([...(local.completedListeningIds ?? []), ...(remote.completedListeningIds ?? [])])]
  const chapterStars: Record<string, number> = { ...(local.chapterStars ?? {}) }
  for (const [id, stars] of Object.entries(remote.chapterStars ?? {})) {
    chapterStars[id] = Math.max(chapterStars[id] ?? 0, stars)
  }
  const radar = { ...local.radar }
  for (const key of MODULES) radar[key] = Math.max(local.radar[key], remote.radar[key])
  const writingMap = new Map<string, { taskId: string; score: number; time: number }>()
  for (const entry of [...local.writingLog, ...remote.writingLog]) {
    writingMap.set(`${entry.taskId}:${entry.time}`, entry)
  }
  const writingLog = [...writingMap.values()].sort((a, b) => a.time - b.time).slice(-2000)
  return {
    id: 1,
    radar,
    skillTree,
    cards: [...new Set([...local.cards, ...remote.cards])],
    narrative,
    writingLog,
    sentencePassed: Math.max(local.sentencePassed, remote.sentencePassed, completedSentenceIds.length),
    listeningPassed: Math.max(local.listeningPassed, remote.listeningPassed, completedListeningIds.length),
    writingDone: Math.max(local.writingDone, remote.writingDone),
    writingScoreSum: Math.max(local.writingScoreSum, remote.writingScoreSum),
    readingDone: Math.max(local.readingDone, remote.readingDone, Object.keys(narrative).length),
    legacySentenceFloor: Math.max(local.legacySentenceFloor ?? 0, remote.legacySentenceFloor ?? 0),
    legacyListeningFloor: Math.max(local.legacyListeningFloor ?? 0, remote.legacyListeningFloor ?? 0),
    completedSentenceIds,
    completedListeningIds,
    stardust: Math.max(local.stardust ?? 0, remote.stardust ?? 0),
    chapterStars,
    mistakes: mergeMistakes(local.mistakes, remote.mistakes)
  }
}

function mergeProfile(local: UserProfile, remote: UserProfile): UserProfile {
  const lastStudyDate = [local.lastStudyDate, remote.lastStudyDate]
    .filter((d): d is string => typeof d === 'string')
    .sort()
    .pop() ?? null
  return {
    id: 1,
    totalXp: Math.max(local.totalXp, remote.totalXp),
    bestCombo: Math.max(local.bestCombo, remote.bestCombo),
    streakDays: Math.max(local.streakDays, remote.streakDays),
    createdAt: Math.min(local.createdAt, remote.createdAt),
    lastStudyDate,
    claimedQuestDates: [...new Set([...local.claimedQuestDates, ...remote.claimedQuestDates])],
    unlockedAchievements: [...new Set([...local.unlockedAchievements, ...remote.unlockedAchievements])],
    settings: local.settings
  }
}

/** 确定性双向合并两份学习快照，不会因晚打开旧设备而覆盖新进度。 */
export function mergeBackups(local: FlowVocabBackupV1, remote: FlowVocabBackupV1): FlowVocabBackupV1 {
  return {
    format: 'flowvocab-backup',
    version: 1,
    exportedAt: new Date().toISOString(),
    profile: mergeProfile(local.profile, remote.profile),
    userWords: mergeUserWords(local.userWords, remote.userWords),
    dailyStats: mergeDailyStats(local.dailyStats, remote.dailyStats),
    sessions: mergeSessions(local.sessions, remote.sessions),
    progress: mergeProgress(local.progress, remote.progress),
    planet: {
      id: 1,
      energy: Math.max(local.planet.energy, remote.planet.energy),
      level: Math.max(local.planet.level, remote.planet.level),
      lastActive: Math.max(local.planet.lastActive, remote.planet.lastActive),
      dailyGoal: local.planet.dailyGoal
    }
  }
}

async function unwrapRemote(raw: unknown, passphrase: string): Promise<FlowVocabBackupV1> {
  const data = isEncryptedEnvelope(raw) ? await decryptSyncPayload(raw, passphrase) : raw
  if (!data || typeof data !== 'object' || (data as Record<string, unknown>).format !== 'flowvocab-backup') {
    throw new Error('远端文件不是有效的 FlowVocab 同步快照')
  }
  return data as FlowVocabBackupV1
}

async function wrapForUpload(backup: FlowVocabBackupV1, passphrase: string): Promise<string> {
  const payload = passphrase.trim() ? await encryptSyncPayload(backup, passphrase.trim()) : backup
  return JSON.stringify(payload, null, 2)
}

export async function syncWithWebDav(config: CloudSyncConfig, fetchImpl: typeof fetch = fetch): Promise<SyncResult> {
  const url = config.webdavUrl.trim()
  if (!/^https?:\/\//i.test(url)) throw new Error('请输入完整的 WebDAV 文件地址（如 https://dav.jianguoyun.com/dav/FlowVocab/sync.json）')
  const authHeaders: Record<string, string> = {}
  if (config.webdavUsername || config.webdavPassword) {
    authHeaders.Authorization = 'Basic ' + btoa(unescape(encodeURIComponent(`${config.webdavUsername}:${config.webdavPassword}`)))
  }
  const local = await exportProgressBackup()
  let merged = local
  let direction: 'uploaded' | 'merged' = 'uploaded'

  const getRes = await fetchImpl(url, { method: 'GET', headers: authHeaders })
  if (getRes.ok) {
    const text = await getRes.text()
    if (text.trim()) {
      const remote = await unwrapRemote(JSON.parse(text), config.passphrase)
      merged = mergeBackups(local, remote)
      await importProgressBackup(merged)
      direction = 'merged'
    }
  } else if (getRes.status !== 404) {
    throw new Error(`读取 WebDAV 失败（HTTP ${getRes.status}）`)
  }

  const body = await wrapForUpload(merged, config.passphrase)
  const putRes = await fetchImpl(url, {
    method: 'PUT',
    headers: { ...authHeaders, 'Content-Type': 'application/json; charset=utf-8' },
    body
  })
  if (!putRes.ok) throw new Error(`写入 WebDAV 失败（HTTP ${putRes.status}）`)
  recordBackupTimestamp()
  return { provider: 'webdav', direction, mergedWords: merged.userWords.length, syncedAt: merged.exportedAt }
}

export async function syncWithGist(config: CloudSyncConfig, fetchImpl: typeof fetch = fetch): Promise<SyncResult> {
  const token = config.gistToken.trim()
  if (!token) throw new Error('请输入具备 gist 权限的 GitHub Personal Access Token')
  const headers = {
    Accept: 'application/vnd.github+json',
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json'
  }
  const local = await exportProgressBackup()
  let merged = local
  let direction: 'uploaded' | 'merged' = 'uploaded'
  let gistId = config.gistId.trim()

  if (gistId) {
    const getRes = await fetchImpl(`https://api.github.com/gists/${encodeURIComponent(gistId)}`, { method: 'GET', headers })
    if (!getRes.ok) throw new Error(`读取 GitHub Gist 失败（HTTP ${getRes.status}）`)
    const gist = await getRes.json() as { files?: Record<string, { content?: string }> }
    const content = gist.files?.[GIST_FILENAME]?.content
    if (content && content.trim()) {
      const remote = await unwrapRemote(JSON.parse(content), config.passphrase)
      merged = mergeBackups(local, remote)
      await importProgressBackup(merged)
      direction = 'merged'
    }
    const body = await wrapForUpload(merged, config.passphrase)
    const patchRes = await fetchImpl(`https://api.github.com/gists/${encodeURIComponent(gistId)}`, {
      method: 'PATCH',
      headers,
      body: JSON.stringify({ files: { [GIST_FILENAME]: { content: body } } })
    })
    if (!patchRes.ok) throw new Error(`更新 GitHub Gist 失败（HTTP ${patchRes.status}）`)
  } else {
    const body = await wrapForUpload(merged, config.passphrase)
    const createRes = await fetchImpl('https://api.github.com/gists', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        description: 'FlowVocab encrypted learning progress sync',
        public: false,
        files: { [GIST_FILENAME]: { content: body } }
      })
    })
    if (!createRes.ok) throw new Error(`创建 GitHub Gist 失败（HTTP ${createRes.status}）`)
    const created = await createRes.json() as { id?: string }
    gistId = created.id || ''
  }
  recordBackupTimestamp()
  return { provider: 'gist', direction, mergedWords: merged.userWords.length, gistId, syncedAt: merged.exportedAt }
}
