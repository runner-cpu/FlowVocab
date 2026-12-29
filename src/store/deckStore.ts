import { create } from 'zustand'
import { db } from './db'
import { readPreference, savePreference } from './preferences'
import { BUILTIN_DECKS, type DeckInfo } from '../data/decks'
import type { CustomDeck, DifficultyLevel, Word } from '../types'

const ACTIVE_DECK_KEY = 'flowvocab-active-deck'

function readActiveDeck(): string {
  if (typeof window === 'undefined') return 'track-default'
  return readPreference(ACTIVE_DECK_KEY) || 'track-default'
}

async function lookupKnownWord(lower: string): Promise<Word | undefined> {
  try {
    const fromBank = await db.wordBank.where('word').equals(lower).first()
    if (fromBank) return fromBank
  } catch {
    // ignore offline/unopened store errors
  }
  const { WORDS } = await import('../data/words')
  return WORDS.find((entry) => entry.word.toLowerCase() === lower)
}

export interface DeckStore {
  activeDeckId: string
  customDecks: CustomDeck[]
  loaded: boolean
  initDecks: () => Promise<void>
  selectDeck: (deckId: string) => void
  createCustomDeck: (name: string, rawText: string, description?: string) => Promise<CustomDeck>
  createDeckFromArticle: (name: string, articleText: string, excludeWords?: ReadonlySet<string>) => Promise<CustomDeck>
  deleteCustomDeck: (deckId: string) => Promise<void>
  listDecks: () => DeckInfo[]
  getDeckWords: (deckId: string, loadedPools: Record<DifficultyLevel, Word[]> | null) => Promise<Word[] | null>
}

export const useDecks = create<DeckStore>((set, get) => ({
  activeDeckId: readActiveDeck(),
  customDecks: [],
  loaded: false,

  initDecks: async () => {
    try {
      const customDecks = await db.customDecks.orderBy('updatedAt').reverse().toArray()
      const active = get().activeDeckId
      const exists = BUILTIN_DECKS.some((d) => d.id === active) || customDecks.some((d) => d.id === active)
      const nextActive = exists ? active : 'track-default'
      if (nextActive !== active) savePreference(ACTIVE_DECK_KEY, nextActive)
      set({ customDecks, activeDeckId: nextActive, loaded: true })
    } catch {
      set({ loaded: true })
    }
  },

  selectDeck: (deckId) => {
    savePreference(ACTIVE_DECK_KEY, deckId)
    set({ activeDeckId: deckId })
  },

  createCustomDeck: async (name, rawText, description) => {
    const cleanName = name.trim().slice(0, 48) || '我的自定义词书'
    const { parseWordListText } = await import('../engine/deckImport')
    const parsed = parseWordListText(rawText)
    if (!parsed.length) throw new Error('未识别到有效英文词条，请检查格式（每行“单词,释义”或制表符分隔）')
    const now = Date.now()
    const deckId = `custom-${now}-${Math.random().toString(36).slice(2, 6)}`
    const words: Word[] = []
    for (const entry of parsed.slice(0, 500)) {
      const match = await lookupKnownWord(entry.word.toLowerCase())
      words.push({
        id: match?.id ?? `${deckId}:${entry.word.toLowerCase()}`,
        word: entry.word,
        phonetic: entry.phonetic || match?.phonetic || '',
        meaning: entry.meaning || match?.meaning || '自定义生词（可结合语境记忆）',
        example: entry.example || match?.example || '',
        exampleCn: match?.exampleCn || '',
        level: match?.level ?? 2,
        pos: entry.pos || match?.pos || 'word',
        tags: ['custom', deckId]
      })
    }
    const deck: CustomDeck = {
      id: deckId,
      name: cleanName,
      description: (description ?? '').trim().slice(0, 120) || `导入自本地词表（共 ${words.length} 词）`,
      words,
      createdAt: now,
      updatedAt: now
    }
    await db.customDecks.put(deck)
    const customDecks = await db.customDecks.orderBy('updatedAt').reverse().toArray()
    savePreference(ACTIVE_DECK_KEY, deck.id)
    set({ customDecks, activeDeckId: deck.id, loaded: true })
    return deck
  },

  createDeckFromArticle: async (name, articleText, excludeWords) => {
    const cleanName = name.trim().slice(0, 48) || '文章生词本'
    const { extractArticleWords } = await import('../engine/deckImport')
    const tokens = extractArticleWords(articleText, excludeWords, 60)
    if (!tokens.length) throw new Error('未能从文本中提取出有效英文生词，请粘贴更多英文内容')
    const now = Date.now()
    const deckId = `article-${now}-${Math.random().toString(36).slice(2, 6)}`
    const words: Word[] = []
    for (const token of tokens) {
      const match = await lookupKnownWord(token)
      words.push({
        id: match?.id ?? `${deckId}:${token}`,
        word: match?.word ?? token,
        phonetic: match?.phonetic || '',
        meaning: match?.meaning || '文章提取生词（补齐离线词库可获得完整释义）',
        example: match?.example || '',
        exampleCn: match?.exampleCn || '',
        level: match?.level ?? 2,
        pos: match?.pos || 'word',
        tags: ['article', deckId]
      })
    }
    const deck: CustomDeck = {
      id: deckId,
      name: cleanName,
      description: `从英文文章/字幕自动提取（共 ${words.length} 词）`,
      words,
      createdAt: now,
      updatedAt: now
    }
    await db.customDecks.put(deck)
    const customDecks = await db.customDecks.orderBy('updatedAt').reverse().toArray()
    savePreference(ACTIVE_DECK_KEY, deck.id)
    set({ customDecks, activeDeckId: deck.id, loaded: true })
    return deck
  },

  deleteCustomDeck: async (deckId) => {
    await db.customDecks.delete(deckId)
    const customDecks = await db.customDecks.orderBy('updatedAt').reverse().toArray()
    const nextActive = get().activeDeckId === deckId ? 'track-default' : get().activeDeckId
    if (nextActive !== get().activeDeckId) savePreference(ACTIVE_DECK_KEY, nextActive)
    set({ customDecks, activeDeckId: nextActive })
  },

  listDecks: () => {
    const custom: DeckInfo[] = get().customDecks.map((deck) => ({
      id: deck.id,
      name: deck.name,
      description: deck.description,
      kind: 'custom',
      countLabel: `${deck.words.length} 词`
    }))
    return [...BUILTIN_DECKS, ...custom]
  },

  getDeckWords: async (deckId, loadedPools) => {
    if (!deckId || deckId === 'track-default') return null
    if (deckId === 'programmer-core') { const { PROGRAMMER_WORDS } = await import('../data/programmerDeck'); return PROGRAMMER_WORDS }
    if (deckId === 'ecdict-cet4' || deckId === 'ecdict-cet6') {
      const tag = deckId === 'ecdict-cet4' ? 'cet4' : 'cet6'
      const allLoaded = loadedPools ? Object.values(loadedPools).flat() : await db.wordBank.toArray()
      const filtered = allLoaded.filter((w) => w.tags?.includes(tag))
      return filtered.length ? filtered : allLoaded
    }
    const fromMem = get().customDecks.find((d) => d.id === deckId)
    if (fromMem) return fromMem.words
    const fromDb = await db.customDecks.get(deckId)
    return fromDb ? fromDb.words : null
  }
}))
