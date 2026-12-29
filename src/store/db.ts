import Dexie, { type Table } from 'dexie'
import type { CustomDeck, UserProfile, UserWord, DailyStat, Session, Progress, Planet, Word } from '../types'
import { normalizeSuccessfulReviews } from '../engine/forget'

export interface WordBankMeta {
  id: number
  version: number
  total: number
  updatedAt: number
  loadedLevels?: number[]
  // 兼容旧版只写入档位、不记录各档数量的数据库。
  levelCounts?: Partial<Record<Word['level'], number>>
}

class FlowVocabDB extends Dexie {
  userProfile!: Table<UserProfile, number>
  userWords!: Table<UserWord, string>
  dailyStats!: Table<DailyStat, string>
  sessions!: Table<Session, number>
  progress!: Table<Progress, number>
  planet!: Table<Planet, number>
  wordBank!: Table<Word, string>
  wordBankMeta!: Table<WordBankMeta, number>
  customDecks!: Table<CustomDeck, string>

  constructor() {
    super('flowvocab-app')
    this.version(1).stores({
      userProfile: 'id',
      userWords: 'id, wordId, status, nextReview',
      dailyStats: 'date',
      sessions: 'id, time, module',
      progress: 'id',
      planet: 'id'
    })
    this.version(2).stores({
      userProfile: 'id',
      userWords: 'id, wordId, status, nextReview',
      dailyStats: 'date',
      sessions: 'id, time, module',
      progress: 'id',
      planet: 'id',
      wordBank: 'id, word, level, source',
      wordBankMeta: 'id'
    })
    this.version(3).stores({}).upgrade(async (tx) => {
      await tx.table('userProfile').toCollection().modify((profile) => {
        if (profile.lastStudyDate === undefined) profile.lastStudyDate = null
        if (profile.claimedQuestDates === undefined) profile.claimedQuestDates = []
        if (profile.unlockedAchievements === undefined) profile.unlockedAchievements = []
      })
      await tx.table('userWords').toCollection().modify((word) => {
        if (word.successfulReviews === undefined) {
          word.successfulReviews = normalizeSuccessfulReviews(word.status, undefined)
        }
      })
    })
    this.version(4).stores({})
    this.version(5).stores({
      customDecks: 'id, updatedAt'
    })
  }
}

export const db = new FlowVocabDB()

db.on('versionchange', () => {
  db.close()
})
