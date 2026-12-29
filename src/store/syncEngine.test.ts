import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { db } from './db'
import { useProgress } from './progressStore'
import { exportProgressBackup } from './backup'
import { encryptSyncPayload } from '../engine/cryptoSync'
import { DEFAULT_SYNC_CONFIG, mergeBackups, syncWithGist, syncWithWebDav } from './syncEngine'

beforeEach(async () => {
  window.localStorage.clear()
  await db.delete()
  await db.open()
  await useProgress.getState().init()
})

afterEach(async () => { vi.restoreAllMocks(); await db.delete() })

describe('cloud sync engine', () => {
  it('deterministically merges two snapshots keeping newer word states and union progress', async () => {
    const local = await exportProgressBackup()
    const remote = structuredClone(local)
    local.profile.totalXp = 120
    remote.profile.totalXp = 250
    local.userWords = [{ id: 'w1', wordId: 'w1', status: 'learning', correct: 1, total: 1, lastReview: 100, nextReview: 200, interval: 1, quality: 2, successfulReviews: 1 }]
    remote.userWords = [
      { id: 'w1', wordId: 'w1', status: 'mastered', correct: 3, total: 3, lastReview: 500, nextReview: 900, interval: 7, quality: 2, successfulReviews: 3 },
      { id: 'w2', wordId: 'w2', status: 'learning', correct: 1, total: 2, lastReview: 300, nextReview: 400, interval: 1, quality: 1, successfulReviews: 1 }
    ]
    const merged = mergeBackups(local, remote)
    expect(merged.profile.totalXp).toBe(250)
    expect(merged.userWords).toHaveLength(2)
    expect(merged.userWords.find((w) => w.wordId === 'w1')?.status).toBe('mastered')
  })

  it('merges encrypted WebDAV and GitHub Gist snapshots end-to-end', async () => {
    const remoteSnapshot = await exportProgressBackup()
    remoteSnapshot.profile.totalXp = 440
    const encrypted = await encryptSyncPayload(remoteSnapshot, 'pass-123')
    let uploadedBody = ''

    const davFetch = vi.fn(async (_url: RequestInfo | URL, init?: RequestInit) => {
      if (init?.method === 'GET') return new Response(JSON.stringify(encrypted), { status: 200 })
      uploadedBody = String(init?.body ?? '')
      return new Response(null, { status: 204 })
    })
    const davResult = await syncWithWebDav({
      ...DEFAULT_SYNC_CONFIG,
      provider: 'webdav',
      webdavUrl: 'https://dav.example.com/flowvocab.json',
      passphrase: 'pass-123'
    }, davFetch as unknown as typeof fetch)
    expect(davResult.direction).toBe('merged')
    expect((await db.userProfile.get(1))?.totalXp).toBe(440)
    expect(uploadedBody).toContain('flowvocab-encrypted-sync')

    const gistFetch = vi.fn(async () => new Response(JSON.stringify({ id: 'gist-new-1' }), { status: 201 }))
    const gistResult = await syncWithGist({
      ...DEFAULT_SYNC_CONFIG,
      provider: 'gist',
      gistToken: 'ghp_test',
      passphrase: ''
    }, gistFetch as unknown as typeof fetch)
    expect(gistResult.direction).toBe('uploaded')
    expect(gistResult.gistId).toBe('gist-new-1')
  })
})
