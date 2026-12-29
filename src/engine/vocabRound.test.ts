import { describe, expect, it } from 'vitest'
import { createVocabQuestion, isVocabAnswerCorrect, vocabModeAt, speakWord } from './vocabRound'
import type { Word } from '../types'

const word: Word = { id: 'a', word: 'Explore', meaning: '探索', phonetic: '/ɪkˈsplɔː/', example: 'Explore the island.', exampleCn: '探索岛屿。', level: 0, pos: 'v.' }
const pool = [word, ...['发现', '航行', '返回', '探索'].map((meaning, i) => ({ ...word, id: String(i), word: `term${i}`, meaning }))]
describe('vocabulary mission questions', () => {
  it('provides four distinct meaning choices with exactly one correct answer, even for a sparse pool', () => {
    for (const words of [pool]) {
      const question = createVocabQuestion(word, words, 'meaning', { random: () => 0 })
      expect(question.options).toHaveLength(4)
      expect(new Set(question.options.map(o => o.text)).size).toBe(4)
      expect(question.options.filter(o => o.correct).map(o => o.text)).toEqual(['探索'])
    }
  })
  it('deduplicates normalized meanings within the same part of speech', () => {
    const duplicate = { ...pool[1], id: 'duplicate', meaning: ' 发现 ' }
    const question = createVocabQuestion(word, [duplicate, ...pool], 'meaning', { random: () => 0 })
    expect(new Set(question.options.map(option => option.text)).size).toBe(4)
  })
  it('keeps the target and phonetic out of the listening prompt and choices', () => {
    const question = createVocabQuestion(word, pool, 'listening', { pronunciationSupported: true })
    expect(question.mode).toBe('listening')
    expect([question.prompt, ...question.options.map(o => o.text)].join(' ')).not.toMatch(/explore|ɪkˈsplɔː/i)
  })
  it('accepts case and surrounding whitespace in spelling but rejects a different word', () => {
    const question = createVocabQuestion(word, pool, 'spelling')
    expect(question.prompt).toBe('探索')
    expect(question.options).toEqual([])
    expect(isVocabAnswerCorrect(question, '  eXpLoRe  ')).toBe(true)
    expect(isVocabAnswerCorrect(question, 'explorer')).toBe(false)
  })
  it.each([[1, false], [9, false], [10, true], [20, true], [29, false], [30, true]])('marks stop %i boss=%s', (number, boss) => {
    expect(createVocabQuestion(word, pool, 'meaning', { number }).boss).toBe(boss)
  })
  it('rotates eligible modes and falls back when speech is unavailable', () => {
    expect([0, 1, 2, 3].map(i => vocabModeAt(i, word, true))).toEqual(['meaning', 'listening', 'spelling', 'meaning'])
    expect(vocabModeAt(1, word, false)).toBe('meaning')
    expect(createVocabQuestion(word, pool, 'listening', { pronunciationSupported: false }).mode).toBe('meaning')
  })
  it('is reproducible with an injected random source without mutating the pool', () => {
    const before = pool.map(w => w.id)
    expect(createVocabQuestion(word, pool, 'meaning', { random: () => 0.4 })).toEqual(createVocabQuestion(word, pool, 'meaning', { random: () => 0.4 }))
    expect(pool.map(w => w.id)).toEqual(before)
  })
  it('prefers same-part-of-speech distractors without duplicate choices', () => {
    const target = { ...word, id: 'target', pos: 'n.', meaning: 'target noun' }
    const nouns = ['noun one', 'noun two', 'noun three'].map((meaning, index) => ({ ...target, id: `n${index}`, meaning }))
    const verbs = ['verb one', 'verb two', 'verb three'].map((meaning, index) => ({ ...target, id: `v${index}`, pos: 'v.', meaning }))
    const question = createVocabQuestion(target, [target, ...nouns, ...verbs], 'meaning', { random: () => 0 })
    expect(question.options.filter(option => !option.correct).map(option => option.text).sort()).toEqual(['noun one', 'noun three', 'noun two'])
    expect(new Set(question.options.map(option => option.text)).size).toBe(4)
    expect(question.options.filter(option => option.correct)).toHaveLength(1)
  })
  it('prefers nouns even when the published shards use full English POS tags', () => {
    const target = { ...word, pos: 'noun' }
    const others = ['verb', 'noun', 'noun', 'noun'].map((pos, i) => ({ ...target, id: String(i), pos, meaning: `choice ${i}` }))
    const result = createVocabQuestion(target, others, 'meaning', { random: () => 0 })
    expect(result.options.map(item => item.text)).not.toContain('choice 0')
  })
  it('does not invent distractors when the loaded ECDICT pool is sparse', () => {
    expect(createVocabQuestion(word, [word], 'meaning', { random: () => 0 }).options).toHaveLength(1)
  })
  it('accepts UK/US spelling equivalents in spelling mode', () => {
    const ukWord: Word = { ...word, word: 'harbour', meaning: '海港' }
    const question = createVocabQuestion(ukWord, [ukWord], 'spelling')
    expect(isVocabAnswerCorrect(question, 'harbor')).toBe(true)
    expect(isVocabAnswerCorrect(question, 'harbour')).toBe(true)
    expect(isVocabAnswerCorrect(question, 'harbors')).toBe(false)
  })
  it('silently reports unavailable speech in an unsupported browser', () => {
    expect(speakWord('explore', 0.9)).toBe(false)
  })
})
