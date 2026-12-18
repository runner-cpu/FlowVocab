// 固定间隔复习，按连续答对次数选择档位。
export const INTERVALS_DAYS = [1, 3, 7, 15, 30]

export function qualityOf(correct: boolean, timeMs: number, medianMs: number): 0 | 1 | 2 {
  if (!correct) return 0
  if (timeMs < medianMs) return 2
  return 1
}

export function nextInterval(prevInterval: number, quality: 0 | 1 | 2, successfulReviews = 0): number {
  // 按本次答题前的连续成功次数排期，不改变旧记录已有的到期日。
  if (quality === 0 || prevInterval <= 0 || successfulReviews <= 0) return INTERVALS_DAYS[0]
  return INTERVALS_DAYS[Math.min(Math.floor(successfulReviews), INTERVALS_DAYS.length - 1)]
}

export function nextStatus(
  status: string,
  quality: 0 | 1 | 2,
  successfulReviews: number
): 'new' | 'learning' | 'mastered' {
  if (quality >= 1) {
    return successfulReviews >= 3 ? 'mastered' : 'learning'
  }
  return status === 'new' ? 'new' : 'learning'
}

export function updateReviewProgress(
  status: string,
  quality: 0 | 1 | 2,
  successfulReviews: number
): { status: 'new' | 'learning' | 'mastered'; successfulReviews: number } {
  const nextSuccessfulReviews = quality >= 1 ? successfulReviews + 1 : 0
  return {
    status: nextStatus(status, quality, nextSuccessfulReviews),
    successfulReviews: nextSuccessfulReviews
  }
}

export function normalizeSuccessfulReviews(status: string, value: number | undefined): number {
  const successfulReviews = value ?? 0
  return status === 'mastered' ? Math.max(successfulReviews, 3) : successfulReviews
}

export function dayKey(ts: number): string {
  const d = new Date(ts)
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${d.getFullYear()}-${m}-${day}`
}
