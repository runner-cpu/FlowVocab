import { create } from 'zustand'
import { readPreference, savePreference } from './preferences'
import type { DifficultyLevel, LearningTrack, ModuleKey, VocabMode } from '../types'

export type NavigablePageKey =
  | 'home'
  | 'dashboard'
  | 'mistakes'
  | 'vocab'
  | 'grammar'
  | 'sentence'
  | 'listening'
  | 'writing'
  | 'reading'

export type PageKey = NavigablePageKey | 'not-found'

const MODULE_KEYS = ['vocab', 'grammar', 'sentence', 'listening', 'writing', 'reading'] as const

export type VocabPlan = { size: 5 | 10 | 30; mode: 'mixed' | 'meaning' | 'spelling' }
export type PageAnchor = 'training-ground' | 'route-map'

function readPlan(): VocabPlan {
  const size = Number(readPreference('flowvocab-round-size'))
  const mode = readPreference('flowvocab-round-mode')
  return { size: size === 10 || size === 30 ? size : 5, mode: mode === 'meaning' || mode === 'spelling' ? mode : 'mixed' }
}

const clearTargets = { reviewWordId: null, reviewWordLevel: null, reviewWordMode: null, reviewTarget: null, dueOnly: false, anchor: null }

interface GameUI {
  page: PageKey
  go: (p: NavigablePageKey, anchor?: PageAnchor) => void
  anchor: PageAnchor | null
  vocabPlan: VocabPlan
  setVocabPlan: (plan: VocabPlan) => void
  dueOnly: boolean
  reviewDue: () => void
  reviewWordId: string | null
  reviewWordLevel: DifficultyLevel | null
  reviewWordMode: VocabMode | null
  reviewWord: (wordId: string, level?: DifficultyLevel, mode?: VocabMode) => void
  consumeReviewWord: () => void
  /** 从错题回顾跳到非词汇模块时，携带要重练的那一题的定位信息。 */
  reviewTarget: { module: ModuleKey; contentId: string } | null
  reviewMistake: (module: ModuleKey, contentId: string) => void
  consumeReviewTarget: () => void
  guideOpen: boolean
  openGuide: () => void
  closeGuide: () => void
  theme: 'light' | 'dark'
  toggleTheme: () => void
  track: LearningTrack
  setTrack: (track: LearningTrack) => void
}

function readTheme(): 'light' | 'dark' {
  if (typeof window === 'undefined') return 'light'
  const stored = readPreference('flowvocab-theme')
  if (stored === 'dark' || stored === 'light') return stored
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

function readTrack(): LearningTrack {
  if (typeof window === 'undefined') return 'middle-high'
  const stored = readPreference('flowvocab-track')
  return stored === 'primary' || stored === 'middle-high' || stored === 'advanced' || stored === 'cet' ? stored : 'middle-high'
}

function applyTheme(theme: 'light' | 'dark') {
  if (typeof document === 'undefined') return
  document.documentElement.dataset.theme = theme
  const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')
  if (meta) meta.content = theme === 'dark' ? '#07182a' : '#f3f7fb'
}

function pageFromHash(hash: string): PageKey {
  const path = hash.replace(/^#/, '') || '/home'
  if (path === '/' || path === '/home' || path === 'main-content') return 'home'
  if (path === '/dashboard') return 'dashboard'
  if (path === '/mistakes') return 'mistakes'
  const match = path.match(/^\/module\/([^/]+)$/)
  if (match && MODULE_KEYS.includes(match[1] as (typeof MODULE_KEYS)[number])) {
    return match[1] as (typeof MODULE_KEYS)[number]
  }
  return 'not-found'
}

function hashForPage(page: NavigablePageKey) {
  return page === 'home' || page === 'dashboard' || page === 'mistakes' ? `#/${page}` : `#/module/${page}`
}

function writePageHash(page: NavigablePageKey) {
  if (typeof window !== 'undefined') window.location.hash = hashForPage(page)
}

const initialTheme = readTheme()
applyTheme(initialTheme)

export const useUI = create<GameUI>((set) => ({
  page: typeof window === 'undefined' ? 'home' : pageFromHash(window.location.hash),
  ...clearTargets,
  go: (page, anchor) => {
    writePageHash(page)
    set(state => state.page === page ? { anchor: anchor ?? null } : { ...clearTargets, page, anchor: anchor ?? null })
  },
  vocabPlan: readPlan(),
  setVocabPlan: (vocabPlan) => {
    savePreference('flowvocab-round-size', String(vocabPlan.size))
    savePreference('flowvocab-round-mode', vocabPlan.mode)
    set({ vocabPlan })
  },
  reviewDue: () => {
    writePageHash('vocab')
    set({ ...clearTargets, page: 'vocab', dueOnly: true })
  },
  reviewWord: (wordId, level, mode) => {
    writePageHash('vocab')
    set({ ...clearTargets, page: 'vocab', reviewWordId: wordId, reviewWordLevel: level ?? null, reviewWordMode: mode ?? null })
  },
  consumeReviewWord: () => set({ reviewWordId: null, reviewWordLevel: null, reviewWordMode: null }),
  reviewMistake: (module, contentId) => {
    writePageHash(module)
    set({ ...clearTargets, page: module, reviewTarget: { module, contentId } })
  },
  consumeReviewTarget: () => set({ reviewTarget: null }),
  guideOpen: false,
  openGuide: () => set({ guideOpen: true }),
  closeGuide: () => {
    if (typeof window !== 'undefined') savePreference('flowvocab-first-run-complete', '1')
    set({ guideOpen: false })
  },
  theme: initialTheme,
  toggleTheme: () => set((state) => {
    const theme = state.theme === 'light' ? 'dark' : 'light'
    if (typeof window !== 'undefined') savePreference('flowvocab-theme', theme)
    applyTheme(theme)
    return { theme }
  }),
  track: readTrack(),
  setTrack: (track) => {
    if (typeof window !== 'undefined') savePreference('flowvocab-track', track)
    set({ track })
  }
}))

if (typeof window !== 'undefined') {
  window.addEventListener('hashchange', () => {
    if (window.location.hash === '#main-content') return
    const page = pageFromHash(window.location.hash)
    if (page !== useUI.getState().page) useUI.setState({ ...clearTargets, page })
  })
}

if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
  const media = window.matchMedia('(prefers-color-scheme: dark)')
  const onSchemeChange = (event: MediaQueryListEvent) => {
    const stored = readPreference('flowvocab-theme')
    if (stored === 'dark' || stored === 'light') return
    const next = event.matches ? 'dark' : 'light'
    applyTheme(next)
    useUI.setState({ theme: next })
  }
  media.addEventListener?.('change', onSchemeChange)
}
