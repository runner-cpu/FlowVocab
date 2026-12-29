import { describe, expect, it } from 'vitest'
import { evaluatePlacement, PLACEMENT_ITEMS } from './placement'

describe('adaptive quick placement', () => {
  it('recommends tracks across score tiers and returns known words', () => {
    const low = evaluatePlacement(PLACEMENT_ITEMS.map((item, i) => ({ item, correct: i < 2 })))
    expect(low.recommendedTrack).toBe('primary')

    const mid = evaluatePlacement(PLACEMENT_ITEMS.map((item, i) => ({ item, correct: i < 6 })))
    expect(mid.recommendedTrack).toBe('middle-high')

    const high = evaluatePlacement(PLACEMENT_ITEMS.map((item) => ({ item, correct: true })))
    expect(high.recommendedTrack).toBe('cet')
    expect(high.knownWords).toHaveLength(PLACEMENT_ITEMS.length)
    expect(high.accuracy).toBe(100)
  })
})
