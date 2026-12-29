import { describe, expect, it } from 'vitest'
import { CONTENT_TOTALS } from './curriculumCounts'
import { GRAMMAR_NODES } from './grammar'
import { SENTENCE_QUESTS } from './sentences'
import { LISTENING_ITEMS } from './listening'
import { WRITING_TASKS } from './writing'
import { CHAPTERS } from './reading'

describe('curriculum content totals contract', () => {
  it('matches every static content library length so lazy entry counts never drift', () => {
    expect(CONTENT_TOTALS).toEqual({
      grammar: GRAMMAR_NODES.length,
      sentence: SENTENCE_QUESTS.length,
      listening: LISTENING_ITEMS.length,
      writing: WRITING_TASKS.length,
      reading: CHAPTERS.length
    })
  })
})
