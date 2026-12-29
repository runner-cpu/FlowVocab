import { describe, expect, it } from 'vitest'
import {
  createFsrsCard,
  forgettingCurve,
  isLeechCard,
  LEECH_LAPSES_THRESHOLD,
  migrateLegacyFsrs,
  ratingFromQuality,
  scheduleFsrs
} from './fsrs'

const DAY = 86_400_000

describe('FSRS-4.5 scheduler', () => {
  it('schedules first good recall for 1 day and grows stability on later recalls', () => {
    const t0 = 1_700_000_000_000
    const first = scheduleFsrs(createFsrsCard(), 3, t0, null)
    expect(first.intervalDays).toBe(1)
    expect(first.card.state).toBe('review')
    expect(first.card.stability).toBeGreaterThan(1)

    const second = scheduleFsrs(first.card, 3, t0 + 2 * DAY, t0)
    expect(second.intervalDays).toBeGreaterThan(first.intervalDays)
    expect(second.card.stability).toBeGreaterThan(first.card.stability)
  })

  it('soft-lands stability on lapse and flags leech cards at threshold', () => {
    const t0 = 1_700_000_000_000
    let card = { ...createFsrsCard(), stability: 20, difficulty: 5, reps: 5, lapses: LEECH_LAPSES_THRESHOLD - 1, state: 'review' as const }
    const missed = scheduleFsrs(card, 1, t0 + 10 * DAY, t0)
    expect(missed.card.state).toBe('relearning')
    expect(missed.card.stability).toBeGreaterThanOrEqual(0.25)
    expect(missed.card.stability).toBeLessThanOrEqual(20)
    expect(missed.nextReview).toBe(t0 + 10 * DAY + 10 * 60_000)
    expect(missed.isLeech).toBe(true)
    expect(isLeechCard(missed.card)).toBe(true)
  })

  it('migrates legacy interval records without losing history and computes forgetting curve', () => {
    const migrated = migrateLegacyFsrs(15, 3, 4, 5)
    expect(migrated.stability).toBe(15)
    expect(migrated.lapses).toBe(1)
    expect(migrated.state).toBe('review')
    expect(forgettingCurve(0, 15)).toBe(1)
    expect(forgettingCurve(15, 15)).toBeCloseTo(0.9, 1)
    expect(ratingFromQuality(0)).toBe(1)
    expect(ratingFromQuality(2, true)).toBe(2)
    expect(ratingFromQuality(2, false)).toBe(3)
  })
})
