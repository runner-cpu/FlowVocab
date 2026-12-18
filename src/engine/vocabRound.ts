import { primaryPos } from '../data/contentValidation'
import { formatMeaning, sameMeaning } from './meaning'
import type { VocabMode, VocabQuestion, Word } from '../types'

export function hasPronunciation(): boolean {
  return typeof window !== 'undefined' && typeof window.speechSynthesis?.speak === 'function' && typeof window.SpeechSynthesisUtterance === 'function'
}

export function speakWord(word: string, rate = 0.9): boolean {
  if (!hasPronunciation()) return false
  try {
    const utterance = new SpeechSynthesisUtterance(word)
    utterance.lang = 'en-US'
    utterance.rate = Number.isFinite(rate) ? Math.min(2, Math.max(0.5, rate)) : 0.9
    window.speechSynthesis.cancel()
    window.speechSynthesis.speak(utterance)
    return true
  } catch {
    return false
  }
}

export function vocabModeAt(index: number, word: Word, pronunciationSupported: boolean): VocabMode {
  const mode = (['meaning', 'listening', 'spelling'] as const)[index % 3]
  if (mode === 'listening' && !pronunciationSupported) return 'meaning'
  if (mode === 'spelling' && !/^[a-z][a-z '-]*$/i.test(word.word)) return 'meaning'
  return mode
}

function shuffle<T>(values: T[], random: () => number): T[] {
  const result = [...values]
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.min(i, Math.max(0, Math.floor(random() * (i + 1))))
    ;[result[i], result[j]] = [result[j], result[i]]
  }
  return result
}
function takeDistractors(word: Word, pool: Word[], random: () => number): string[] {
  const pos = primaryPos(word)
  const seen = new Set([formatMeaning(word.meaning)])
  const picked: string[] = []
  const groups: string[][] = [[], [], []]
  for (const entry of pool) {
    if (entry.id === word.id) continue
    const meaning = formatMeaning(entry.meaning)
    if (!meaning || seen.has(meaning)) continue
    const rank = primaryPos(entry) === pos ? 0 : entry.level === word.level ? 1 : 2
    groups[rank].push(meaning)
  }
  for (const group of groups) {
    while (group.length && picked.length < 3) {
      const index = Math.min(group.length - 1, Math.floor(random() * group.length))
      const [meaning] = group.splice(index, 1)
      if (seen.has(meaning)) continue
      seen.add(meaning)
      picked.push(meaning)
    }
    if (picked.length === 3) break
  }
  return picked
}

interface QuestionOptions {
  random?: () => number
  number?: number
  pronunciationSupported?: boolean
  fallbackMeanings?: string[]
}

export function createVocabQuestion(word: Word, pool: Word[], requestedMode: VocabMode, {
  random = Math.random, number = 1, pronunciationSupported = hasPronunciation(), fallbackMeanings,
}: QuestionOptions = {}): VocabQuestion {
  const mode = requestedMode === 'listening' && !pronunciationSupported ? 'meaning' : requestedMode
  const options: VocabQuestion['options'] = []
  const answer = formatMeaning(word.meaning)
  if (mode !== 'spelling') {
    const meanings = [answer, ...takeDistractors(word, pool, random)]
    if (meanings.length < 4 && fallbackMeanings) {
      for (const label of shuffle(fallbackMeanings, random)) {
        const text = formatMeaning(label)
        if (text && !meanings.includes(text)) meanings.push(text)
        if (meanings.length === 4) break
      }
    }
    options.push(...shuffle(meanings, random).map(text => ({ text, correct: text === answer })))
  }
  return { word, mode, prompt: mode === 'listening' ? '听发音，选择对应释义' : mode === 'spelling' ? answer : word.word, options, boss: number > 0 && number % 10 === 0 }
}

export function isVocabAnswerCorrect(question: VocabQuestion, answer: string): boolean {
  return question.mode === 'spelling'
    ? answer.trim().toLowerCase() === question.word.word.trim().toLowerCase()
    : question.options.some(option => option.correct && sameMeaning(option.text, answer))
}
