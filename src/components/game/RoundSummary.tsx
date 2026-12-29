import { useEffect, useRef } from 'react'
import { RotateCcw } from 'lucide-react'
import { starsForResult } from '../../engine/chapters'
import { SETTLE_MIN_ANSWERS, useChapterResult } from './ChapterShell'
import FlowGuide from './FlowGuide'
import StarRating from '../ui/StarRating'

export interface RoundResult {
  total: number
  correct: number
  maxCombo: number
  xp: number
  rewards: string[]
  leveledUp: boolean
  missedIds?: string[]
  skippedKnown?: number
}

export default function RoundSummary({
  result,
  onRestart,
  onRetryMissed,
  busy,
  restartLabel = '再启一段航程'
}: {
  restartLabel?: string
  result: RoundResult
  onRestart: () => void
  onRetryMissed?: () => void
  busy: boolean
}) {
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => { heading.current?.focus() }, [])
  const accuracy = result.total ? Math.round(result.correct / result.total * 100) : 0
  const { stardust } = useChapterResult()
  const stars = starsForResult(result.total, result.correct, result.maxCombo)
  const missedCount = result.missedIds?.length ?? 0

  return <section className="card mission-summary" aria-label="词汇航程战报">
    <FlowGuide state={result.leveledUp ? 'level-up' : result.correct ? 'hit' : 'miss'} />
    <p className="mission-eyebrow">EXPEDITION COMPLETE</p>
    <h2 tabIndex={-1} ref={heading}>航程完成</h2>
    <p className="muted">
      已抵达 {result.total} 站 · 答对 {result.correct} 题
      {result.skippedKnown ? ` · 熟词跳过 ${result.skippedKnown} 个` : ''}
    </p>
    {result.total >= SETTLE_MIN_ANSWERS
      ? <div className="summary-stars" role="group" aria-label="本轮星级"><StarRating count={stars} size={30} /><small>{stars} / 3</small>{stardust > 0 && <span>获得星尘 +{stardust}</span>}</div>
      : <p className="muted">本次复习已记录，至少完成 {SETTLE_MIN_ANSWERS} 题才结算章节星级。</p>}
    <div className="mission-result-grid">
      <div role="group" aria-label="正确率"><span>正确率</span><strong>{accuracy}%</strong></div>
      <div role="group" aria-label="本轮最高连击"><span>最高连击</span><strong>{result.maxCombo}</strong></div>
      <div role="group" aria-label="本轮经验"><span>获得经验</span><strong>{result.xp} XP</strong></div>
    </div>
    <h3>新解锁奖励</h3>
    {result.rewards.length ? <ul className="mission-rewards">{result.rewards.map(reward => <li key={reward}>{reward}</li>)}</ul> : <p className="muted">这次没有新奖励，经验已计入你的成长航迹。</p>}
    <div className="summary-actions">
      {missedCount > 0 && onRetryMissed && (
        <button className="btn btn-ghost" disabled={busy} onClick={onRetryMissed}>
          <RotateCcw size={15} aria-hidden="true" /> 重练本轮错题（{missedCount}）
        </button>
      )}
      <button className="btn btn-primary" disabled={busy} onClick={onRestart}>{busy ? '准备启航…' : restartLabel}</button>
    </div>
  </section>
}
