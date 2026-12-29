import { primaryPos } from '../data/contentValidation'
import { formatShortMeaning, sameMeaning } from './meaning'
import type { VocabMode, VocabQuestion, Word } from '../types'

const UK_US_PAIRS: ReadonlyArray<[string, string]> = [
  ['grey', 'gray'], ['greyish', 'grayish'], ['harbour', 'harbor'], ['colour', 'color'],
  ['favour', 'favor'], ['favourite', 'favorite'], ['honour', 'honor'], ['humour', 'humor'],
  ['labour', 'labor'], ['neighbour', 'neighbor'], ['neighbourhood', 'neighborhood'],
  ['behaviour', 'behavior'], ['flavour', 'flavor'], ['odour', 'odor'], ['rumour', 'rumor'],
  ['saviour', 'savior'], ['splendour', 'splendor'], ['vapour', 'vapor'], ['vigour', 'vigor'],
  ['centre', 'center'], ['theatre', 'theater'], ['metre', 'meter'], ['litre', 'liter'],
  ['fibre', 'fiber'], ['sombre', 'somber'], ['spectre', 'specter'], ['meagre', 'meager'],
  ['travelling', 'traveling'], ['travelled', 'traveled'], ['traveller', 'traveler'],
  ['cancelled', 'canceled'], ['cancelling', 'canceling'], ['labelled', 'labeled'],
  ['catalogue', 'catalog'], ['dialogue', 'dialog'], ['programme', 'program'],
  ['defence', 'defense'], ['licence', 'license'], ['offence', 'offense'], ['practise', 'practice'],
  ['analyse', 'analyze'], ['organise', 'organize'], ['realise', 'realize'], ['recognise', 'recognize'],
  ['apologise', 'apologize'], ['criticise', 'criticize'], ['emphasise', 'emphasize'],
  ['summarise', 'summarize'], ['specialise', 'specialize'], ['memorise', 'memorize'],
  ['woollen', 'woolen'], ['maths', 'math'], ['cheque', 'check'], ['tyre', 'tire'],
  ['pyjamas', 'pajamas'], ['jewellery', 'jewelry'], ['marvellous', 'marvelous'],
  ['skilful', 'skillful'], ['fulfil', 'fulfill'], ['enrol', 'enroll'], ['ageing', 'aging'],
  ['judgement', 'judgment'], ['acknowledgement', 'acknowledgment'], ['plough', 'plow'],
  ['draught', 'draft'], ['kerb', 'curb'], ['mould', 'mold'], ['aeroplane', 'airplane'],
  ['aluminium', 'aluminum'], ['axe', 'ax'], ['cosy', 'cozy'], ['doughnut', 'donut'],
  ['moustache', 'mustache'], ['sceptical', 'skeptical'], ['storey', 'story'],
  ['sulphur', 'sulfur'], ['yoghurt', 'yogurt']
]

const SPELLING_EQUIV = new Map<string, string>()
for (const [uk, us] of UK_US_PAIRS) {
  SPELLING_EQUIV.set(uk, us)
  SPELLING_EQUIV.set(us, us)
}

export function normalizeSpelling(value: string): string {
  const normalized = value.trim().toLowerCase().replace(/s+/g, ' ')
  return SPELLING_EQUIV.get(normalized) ?? normalized
}

export function hasPronunciation(): boolean {
  return typeof window !== 'undefined' && typeof window.speechSynthesis?.speak === 'function' && typeof window.SpeechSynthesisUtterance === 'function'
}

function pickEnglishVoice(): SpeechSynthesisVoice | null {
  try {
    const voices = window.speechSynthesis.getVoices?.() ?? []
    if (!voices.length) return null
    const english = voices.filter((voice) => /^en[-_]/i.test(voice.lang))
    if (!english.length) return null
    return english.find((voice) => /en[-_]US/i.test(voice.lang) && /natural|neural|google|samantha|aria|jenny|zira/i.test(voice.name))
      ?? english.find((voice) => /en[-_]US/i.test(voice.lang))
      ?? english[0]
  } catch {
    return null
  }
}

export function speakWord(word: string, rate = 0.9): boolean {
  if (!hasPronunciation()) return false
  try {
    const utterance = new SpeechSynthesisUtterance(word)
    utterance.lang = 'en-US'
    const preferred = pickEnglishVoice()
    if (preferred) utterance.voice = preferred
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

function isConfusable(left: string, right: string): boolean {
  const a = left.toLowerCase()
  const b = right.toLowerCase()
  if (a === b || Math.abs(a.length - b.length) > 2) return false
  if (a.length < 3 || b.length < 3) return false
  if (a[0] === b[0] && a[a.length - 1] === b[b.length - 1]) return true
  // Bounded edit distance <= 2 check
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i += 1) {
    const curr = [i]
    let rowMin = i
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1
      const val = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost)
      curr.push(val)
      if (val < rowMin) rowMin = val
    }
    if (rowMin > 2) return false
    prev = curr
  }
  return prev[b.length] <= 2
}

function takeDistractors(word: Word, pool: Word[], random: () => number): string[] {
  const pos = primaryPos(word)
  const seen = new Set([formatShortMeaning(word.meaning)])
  const picked: string[] = []
  // 优先同词性且形近（提升辨析度），其次同词性常规词，其次同档，最后兜底池。
  const groups: string[][] = [[], [], [], []]
  for (const entry of pool) {
    if (entry.id === word.id) continue
    const meaning = formatShortMeaning(entry.meaning)
    if (!meaning || seen.has(meaning)) continue
    const samePos = primaryPos(entry) === pos
    const rank = samePos && isConfusable(word.word, entry.word) ? 0 : samePos ? 1 : entry.level === word.level ? 2 : 3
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
  const answer = formatShortMeaning(word.meaning)
  if (mode !== 'spelling') {
    const meanings = [answer, ...takeDistractors(word, pool, random)]
    if (meanings.length < 4 && fallbackMeanings) {
      for (const label of shuffle(fallbackMeanings, random)) {
        const text = formatShortMeaning(label)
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
    ? normalizeSpelling(answer) === normalizeSpelling(question.word.word)
    : question.options.some(option => option.correct && sameMeaning(option.text, answer))
}
