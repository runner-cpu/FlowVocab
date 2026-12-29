import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { db } from './db'
import { exportProgressBackup, importProgressBackup } from './backup'
import { useProgress } from './progressStore'
import { SENTENCE_QUESTS } from '../data/sentences'

const profile = { id: 1, totalXp: 12, bestCombo: 3, streakDays: 2, lastStudyDate: null, claimedQuestDates: [], unlockedAchievements: [], createdAt: 1, settings: { zenMode: false, volume: .8, voiceRate: .9 } }
const progress = { id: 1, legacySentenceFloor: 0, legacyListeningFloor: 0, radar: { vocab: 0, grammar: 0, sentence: 0, listening: 0, writing: 0, reading: 0 }, skillTree: {}, cards: [], narrative: {}, writingLog: [], sentencePassed: 0, listeningPassed: 0, writingDone: 0, writingScoreSum: 0, readingDone: 0 }
const planet = { id: 1, energy: 4, level: 0, lastActive: 1, dailyGoal: 100 }

beforeEach(async () => {
  await db.delete(); await db.open()
  await db.userProfile.put(profile)
  await db.userWords.put({ id: 'u1', wordId: 'bank-1', status: 'learning', correct: 1, total: 2, lastReview: 1, nextReview: 2, interval: 1, quality: 3, successfulReviews: 1 })
  await db.dailyStats.put({ date: '2026-09-27', xp: 12, energy: 4, comboMax: 3, modules: { vocab: 1, grammar: 0, sentence: 0, listening: 0, writing: 0, reading: 0 } })
  await db.sessions.put({ id: 1, time: 1, module: 'vocab', comboMax: 3, correct: 1, total: 2, difficultyFlow: [1], energy: 4 })
  await db.progress.put(progress); await db.planet.put(planet)
  await db.wordBank.put({ id: 'bank-1', word: 'retain', phonetic: '', meaning: 'keep', example: '', exampleCn: '', level: 0, pos: 'v' })
  await db.wordBankMeta.put({ id: 1, version: 1, total: 1, updatedAt: 1 })
  await useProgress.getState().init()
})
afterEach(async () => { await db.delete() })

describe('local progress backup', () => {
  it('includes a queued answer in one consistent export snapshot', async () => {
    const answer = useProgress.getState().answer({ module: 'vocab', wordId: 'bank-1', correct: true, timeMs: 4000 })
    const backup = await exportProgressBackup()
    await answer
    expect(backup.profile.totalXp).toBe((await db.userProfile.get(1))?.totalXp)
    expect(backup.userWords[0].total).toBe(3)
  })

  it('rejects invalid completed-content identifiers before replacing progress', async () => {
    const backup = await exportProgressBackup()
    backup.progress.completedSentenceIds = ['p1', 'p1']
    await expect(importProgressBackup(backup)).rejects.toThrow('Invalid FlowVocab backup')
    expect(await db.progress.get(1)).toEqual(progress)
  })

  it('exports only user-owned tables in the versioned format', async () => {
    const backup = await exportProgressBackup()
    expect(backup).toMatchObject({ format: 'flowvocab-backup', version: 1, profile, progress, planet })
    expect(Date.parse(backup.exportedAt)).toBeTruthy()
    expect(backup).not.toHaveProperty('wordBank')
    expect(backup).not.toHaveProperty('wordBankMeta')
  })

  it('replaces every user table while retaining the lexical bank', async () => {
    const next = await exportProgressBackup()
    next.profile.totalXp = 99; next.userWords = []; next.dailyStats = []; next.sessions = []
    next.progress.sentencePassed = SENTENCE_QUESTS.length + 4; next.progress.legacySentenceFloor = SENTENCE_QUESTS.length + 4; next.progress.radar = { vocab: 77, grammar: 66, sentence: 55, listening: 44, writing: 33, reading: 22 }; next.planet.energy = 88
    await importProgressBackup(next)
    expect(await db.userProfile.get(1)).toMatchObject({ totalXp: 99 })
    expect(await db.userWords.count()).toBe(0)
    expect(await db.dailyStats.count()).toBe(0)
    expect(await db.sessions.count()).toBe(0)
    // 备份里的进度会被裁到当前内容库规模，避免恢复出比题库还多的「已通过」数。
    expect(await db.progress.get(1)).toMatchObject({ sentencePassed: SENTENCE_QUESTS.length })
    expect((await db.progress.get(1))?.radar).toEqual(next.progress.radar)
    expect(await db.planet.get(1)).toMatchObject({ energy: 88 })
    expect(await db.wordBank.get('bank-1')).toMatchObject({ word: 'retain' })
    expect(useProgress.getState().profile?.totalXp).toBe(99)
    expect(useProgress.getState().progress?.sentencePassed).toBe(SENTENCE_QUESTS.length)
    expect(useProgress.getState().progress?.radar).toEqual(next.progress.radar)
  })

  it('rejects malformed data without changing stored progress', async () => {
    const invalid = { ...(await exportProgressBackup()), version: 2 }
    await expect(importProgressBackup(invalid)).rejects.toThrow()
    expect(await db.userProfile.get(1)).toEqual(profile)
    expect(await db.userWords.count()).toBe(1)
  })

  it.each([
    ['duplicate user-word id', (value: Awaited<ReturnType<typeof exportProgressBackup>>) => { value.userWords.push({ ...value.userWords[0], wordId: 'another-word' }) }],
    ['duplicate user-word wordId', (value: Awaited<ReturnType<typeof exportProgressBackup>>) => { value.userWords.push({ ...value.userWords[0], id: 'another-id' }) }],
    ['invalid daily date', (value: Awaited<ReturnType<typeof exportProgressBackup>>) => { value.dailyStats[0].date = 'not-a-date' }],
    ['daily module count greater than total', (value: Awaited<ReturnType<typeof exportProgressBackup>>) => { value.dailyStats[0].modules.vocab = -1 }],
    ['session correct greater than total', (value: Awaited<ReturnType<typeof exportProgressBackup>>) => { value.sessions[0].correct = value.sessions[0].total + 1 }],
    ['radar value outside range', (value: Awaited<ReturnType<typeof exportProgressBackup>>) => { value.progress.radar.vocab = 101 }],
    ['negative planet energy', (value: Awaited<ReturnType<typeof exportProgressBackup>>) => { value.planet.energy = -1 }]
  ])('rejects %s before touching stored tables', async (_label, mutate) => {
    const invalid = await exportProgressBackup()
    mutate(invalid)
    await expect(importProgressBackup(invalid)).rejects.toThrow('Invalid FlowVocab backup')
    expect(await db.userProfile.get(1)).toEqual(profile)
    expect(await db.userWords.count()).toBe(1)
    expect(await db.progress.get(1)).toEqual(progress)
  })

  it('waits for an in-flight answer before replacing the snapshot', async () => {
    let release!: () => void
    const gate = new Promise<void>((resolve) => { release = resolve })
    const holdProgressWrite = () => gate
    db.progress.hook('updating', holdProgressWrite)
    const answerPromise = useProgress.getState().answer({ module: 'vocab', wordId: 'bank-1', correct: true, timeMs: 4000 })
    await Promise.resolve()
    const next = await exportProgressBackup()
    next.profile.totalXp = 99
    const importPromise = importProgressBackup(next)
    await Promise.resolve()
    release()
    try {
      await Promise.all([answerPromise, importPromise])
    } finally {
      db.progress.hook('updating').unsubscribe(holdProgressWrite)
    }
    expect((await db.userProfile.get(1))?.totalXp).toBe(99)
  })

  it('whitelists fields and recomputes canonical mistake IDs on import', async () => {
    const dirty = await exportProgressBackup() as unknown as Record<string, unknown>
    ;(dirty.planet as Record<string, unknown>).injected = 'malicious'
    ;(dirty.progress as Record<string, unknown>).extraProp = 'strip-me'
    ;(dirty.progress as Record<string, unknown>).mistakes = [{
      id: 'forged:ghost-id',
      module: 'vocab',
      contentId: 'bank-1',
      prompt: 'retain',
      tag: 'word-choice',
      count: 1,
      firstAt: 1,
      lastAt: 2
    }]
    await importProgressBackup(dirty)
    expect(await db.planet.get(1)).not.toHaveProperty('injected')
    const savedProgress = await db.progress.get(1)
    expect(savedProgress).not.toHaveProperty('extraProp')
    expect(savedProgress?.mistakes?.[0]?.id).toBe('vocab:bank-1')
  })

  it('rolls back all user tables when an import write fails', async () => {
    const next = await exportProgressBackup(); next.profile.totalXp = 99
    const fail = () => { throw new Error('disk full') }
    db.progress.hook('creating', fail)
    try { await expect(importProgressBackup(next)).rejects.toThrow('disk full') } finally { db.progress.hook('creating').unsubscribe(fail) }
    expect(await db.userProfile.get(1)).toEqual(profile)
    expect(await db.progress.get(1)).toEqual(progress)
  })
})
