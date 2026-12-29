/**
 * 纯前端 FSRS-4.5 间隔重复调度引擎（零外部依赖）。
 *
 * 核心优势：
 * - 基于 DSR（Difficulty / Stability / Retrievability）三变量预测遗忘曲线。
 * - 遗忘软着陆：已学老词答错后保留部分稳定性，不从零清零。
 * - 顽固词（Leech）识别：累计遗忘 >= 4 次自动标记，优先安排强化复习。
 * - 兼容现有 UserWord 记录：老数据无损迁移，首次答对平稳进入 1 天复习周期。
 */

export type FsrsRating = 1 | 2 | 3 | 4 // 1=Again, 2=Hard, 3=Good, 4=Easy
export type FsrsState = 'new' | 'learning' | 'review' | 'relearning'

export interface FsrsCard {
  stability: number
  difficulty: number
  elapsedDays: number
  scheduledDays: number
  reps: number
  lapses: number
  state: FsrsState
}

export interface FsrsResult {
  card: FsrsCard
  intervalDays: number
  nextReview: number
  retrievability: number
  isLeech: boolean
}

export const LEECH_LAPSES_THRESHOLD = 4
const DAY_MS = 86_400_000
const RELEARN_STEP_MS = 10 * 60_000 // 10 分钟同日重学步长
const REQUEST_RETENTION = 0.9
const MAXIMUM_INTERVAL = 365
const DECAY = -0.5
const FACTOR = 19 / 81 // 0.9^(1/-0.5) - 1

// FSRS-4.5 官方默认 17 参数权重
const W = [
  0.4872, 1.4003, 3.7145, 13.8206,
  5.1618, 1.2298, 0.8975, 0.031,
  1.6474, 0.1367, 1.0461,
  2.1072, 0.0793, 0.3246, 1.587,
  0.2272, 2.8755
] as const

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

export function createFsrsCard(): FsrsCard {
  return {
    stability: 0,
    difficulty: 0,
    elapsedDays: 0,
    scheduledDays: 0,
    reps: 0,
    lapses: 0,
    state: 'new'
  }
}

/** 从旧版固定梯子记录无损推导 FSRS 初始卡片。 */
export function migrateLegacyFsrs(intervalDays: number, successfulReviews: number, correct: number, total: number): FsrsCard {
  if (total <= 0) return createFsrsCard()
  const lapses = Math.max(0, total - correct)
  const stability = Math.max(0.5, intervalDays || (successfulReviews > 0 ? 1 : 0.5))
  const errorRate = total > 0 ? lapses / total : 0
  const difficulty = clamp(5 + errorRate * 4, 1, 10)
  return {
    stability: Number(stability.toFixed(2)),
    difficulty: Number(difficulty.toFixed(2)),
    elapsedDays: 0,
    scheduledDays: Math.max(0, Math.round(intervalDays)),
    reps: total,
    lapses,
    state: successfulReviews > 0 ? 'review' : 'learning'
  }
}

export function forgettingCurve(elapsedDays: number, stability: number): number {
  if (stability <= 0) return 0
  const t = Math.max(0, elapsedDays)
  return Math.pow(1 + (FACTOR * t) / stability, DECAY)
}

export function nextIntervalFromStability(stability: number, targetRetention = REQUEST_RETENTION): number {
  const r = clamp(targetRetention, 0.7, 0.97)
  const raw = (stability / FACTOR) * (Math.pow(r, 1 / DECAY) - 1)
  return clamp(Math.round(raw), 1, MAXIMUM_INTERVAL)
}

function initDifficulty(rating: FsrsRating): number {
  return clamp(W[4] - (rating - 3) * W[5], 1, 10)
}

function nextDifficulty(current: number, rating: FsrsRating): number {
  const d = current - W[6] * (rating - 3)
  const meanReverted = W[7] * initDifficulty(3) + (1 - W[7]) * d
  return clamp(meanReverted, 1, 10)
}

function initStability(rating: FsrsRating): number {
  return Math.max(0.1, W[rating - 1])
}

function nextRecallStability(d: number, s: number, r: number, rating: FsrsRating): number {
  const hardPenalty = rating === 2 ? W[15] : 1
  const easyBonus = rating === 4 ? W[16] : 1
  const growth = Math.exp(W[8]) * (11 - d) * Math.pow(Math.max(s, 0.1), -W[9]) * (Math.exp((1 - r) * W[10]) - 1) * hardPenalty * easyBonus
  return Math.max(0.1, s * (1 + growth))
}

function nextForgetStability(d: number, s: number, r: number): number {
  const candidate = W[11] * Math.pow(d, -W[12]) * (Math.pow(s + 1, W[13]) - 1) * Math.exp((1 - r) * W[14])
  // 遗忘软着陆：保留旧稳定性的一定比例下限，但不高于原稳定性
  return clamp(candidate, 0.25, Math.max(0.25, s))
}

export function ratingFromQuality(quality: 0 | 1 | 2, hintUsed = false): FsrsRating {
  if (quality === 0) return 1
  if (hintUsed) return 2
  return quality === 2 ? 3 : 2
}

/** 执行一次 FSRS-4.5 复习调度。 */
export function scheduleFsrs(
  prev: FsrsCard | undefined,
  rating: FsrsRating,
  now: number,
  lastReview: number | null
): FsrsResult {
  const card = prev ?? createFsrsCard()
  const elapsedDays = lastReview !== null ? Math.max(0, (now - lastReview) / DAY_MS) : 0
  const reps = card.reps + 1

  if (card.state === 'new' || card.stability <= 0) {
    const difficulty = initDifficulty(rating)
    const stability = initStability(rating)
    if (rating === 1) {
      const nextCard: FsrsCard = {
        stability: Number(stability.toFixed(2)),
        difficulty: Number(difficulty.toFixed(2)),
        elapsedDays: 0,
        scheduledDays: 1,
        reps,
        lapses: card.lapses + 1,
        state: 'learning'
      }
      return {
        card: nextCard,
        intervalDays: 1,
        nextReview: now + RELEARN_STEP_MS,
        retrievability: 0,
        isLeech: nextCard.lapses >= LEECH_LAPSES_THRESHOLD
      }
    }
    // 首次答对平稳进入第 1 天复习，后续复审按稳定性快速拉长
    const scheduledDays = rating === 4 ? nextIntervalFromStability(stability) : 1
    const nextCard: FsrsCard = {
      stability: Number(stability.toFixed(2)),
      difficulty: Number(difficulty.toFixed(2)),
      elapsedDays: 0,
      scheduledDays,
      reps,
      lapses: card.lapses,
      state: 'review'
    }
    return {
      card: nextCard,
      intervalDays: scheduledDays,
      nextReview: now + scheduledDays * DAY_MS,
      retrievability: 1,
      isLeech: nextCard.lapses >= LEECH_LAPSES_THRESHOLD
    }
  }

  const retrievability = forgettingCurve(elapsedDays, card.stability)
  const difficulty = nextDifficulty(card.difficulty, rating)

  if (rating === 1) {
    const stability = nextForgetStability(difficulty, card.stability, retrievability)
    const lapses = card.lapses + 1
    const nextCard: FsrsCard = {
      stability: Number(stability.toFixed(2)),
      difficulty: Number(difficulty.toFixed(2)),
      elapsedDays: Number(elapsedDays.toFixed(2)),
      scheduledDays: 1,
      reps,
      lapses,
      state: 'relearning'
    }
    return {
      card: nextCard,
      intervalDays: 1,
      nextReview: now + RELEARN_STEP_MS,
      retrievability: Number(retrievability.toFixed(3)),
      isLeech: lapses >= LEECH_LAPSES_THRESHOLD
    }
  }

  const stability = nextRecallStability(difficulty, card.stability, retrievability, rating)
  const scheduledDays = nextIntervalFromStability(stability)
  const nextCard: FsrsCard = {
    stability: Number(stability.toFixed(2)),
    difficulty: Number(difficulty.toFixed(2)),
    elapsedDays: Number(elapsedDays.toFixed(2)),
    scheduledDays,
    reps,
    lapses: card.lapses,
    state: 'review'
  }
  return {
    card: nextCard,
    intervalDays: scheduledDays,
    nextReview: now + scheduledDays * DAY_MS,
    retrievability: Number(retrievability.toFixed(3)),
    isLeech: nextCard.lapses >= LEECH_LAPSES_THRESHOLD
  }
}

export function isLeechCard(card: FsrsCard | undefined): boolean {
  return (card?.lapses ?? 0) >= LEECH_LAPSES_THRESHOLD
}
