import { describe, expect, it } from 'vitest'
import { exportMistakesToAnkiTsv, exportWordsToAnkiTsv, extractArticleWords, parseWordListText } from './deckImport'

describe('deck import and Anki export', () => {
  it('parses CSV/TSV/TXT word lists, skips headers, handles quotes and deduplicates', () => {
    const raw = [
      'word,meaning,phonetic,example',
      'algorithm,"n. 算法, 流程",/ˈælɡərɪðəm/,Use a fast algorithm.',
      'Algorithm,重复词条',
      'idempotent\tadj. 幂等的',
      '# comment line',
      'resilient'
    ].join('\n')
    const parsed = parseWordListText(raw)
    expect(parsed).toHaveLength(3)
    expect(parsed[0]).toEqual({ word: 'algorithm', meaning: 'n. 算法, 流程', phonetic: '/ˈælɡərɪðəm/', example: 'Use a fast algorithm.' })
    expect(parsed[1]).toMatchObject({ word: 'idempotent', meaning: 'adj. 幂等的' })
    expect(parsed[2]).toMatchObject({ word: 'resilient', meaning: '' })
  })

  it('extracts candidate vocabulary from SRT subtitles while filtering stopwords and timestamps', () => {
    const srt = ['1', '00:00:01,000 --> 00:00:04,500', '<i>Distributed</i> systems need deterministic telemetry and deterministic caching.'].join('\n')
    const words = extractArticleWords(srt, new Set(['systems']))
    expect(words[0]).toBe('deterministic')
    expect(words).toContain('distributed')
    expect(words).toContain('telemetry')
    expect(words).not.toContain('systems')
    expect(words).not.toContain('and')
  })

  it('exports words and mistakes as Anki-compatible TSV', () => {
    const wordsTsv = exportWordsToAnkiTsv([{
      id: 'w1', word: 'cache', phonetic: '/kæʃ/', meaning: 'n. 缓存', example: 'Warm the cache.', exampleCn: '', level: 2, pos: 'noun'
    }], 'Dev')
    expect(wordsTsv).toContain('#separator:tab')
    expect(wordsTsv).toContain('cache\tn. 缓存\t/kæʃ/\tWarm the cache.\tDev')

    const mistakesTsv = exportMistakesToAnkiTsv([{
      id: 'vocab:w1', module: 'vocab', contentId: 'w1', prompt: 'cache', chosen: 'cash', correctAnswer: 'n. 缓存', tag: 'word-choice', explain: '区分同音词', count: 2, firstAt: 1, lastAt: 2
    }])
    expect(mistakesTsv).toContain('FlowVocab::vocab::word-choice')
  })
})
