import { useEffect, useMemo, useRef, useState } from 'react'
import { Compass, X } from 'lucide-react'
import { evaluatePlacement, PLACEMENT_ITEMS, type PlacementItem, type PlacementResult } from '../../engine/placement'
import { LEARNING_TRACKS } from '../../types'
import { useUI } from '../../store/gameStore'
import { useProgress } from '../../store/progressStore'
import { db } from '../../store/db'

function optionsFor(item: PlacementItem): string[] {
  const all = [item.meaning, ...item.distractors]
  const seed = item.word.split('').reduce((sum, ch) => sum + ch.charCodeAt(0), 0)
  const offset = seed % all.length
  return [...all.slice(offset), ...all.slice(0, offset)]
}

export default function PlacementModal({ onClose }: { onClose: () => void }) {
  const setTrack = useUI((s) => s.setTrack)
  const markWordKnown = useProgress((s) => s.markWordKnown)
  const [step, setStep] = useState(0)
  const [answers, setAnswers] = useState<Array<{ item: PlacementItem; correct: boolean }>>([])
  const [result, setResult] = useState<PlacementResult | null>(null)
  const [applying, setApplying] = useState(false)
  const closeBtn = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    closeBtn.current?.focus()
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { event.preventDefault(); onClose() }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  const item = PLACEMENT_ITEMS[step]
  const choices = useMemo(() => (item ? optionsFor(item) : []), [item])

  const pick = (choice: string | null) => {
    if (!item) return
    const next = [...answers, { item, correct: choice === item.meaning }]
    setAnswers(next)
    if (step + 1 >= PLACEMENT_ITEMS.length) {
      setResult(evaluatePlacement(next))
    } else {
      setStep(step + 1)
    }
  }

  const applyResult = async () => {
    if (!result) return
    setApplying(true)
    try {
      setTrack(result.recommendedTrack)
      for (const word of result.knownWords) {
        const stored = await db.wordBank.where('word').equals(word.toLowerCase()).first().catch(() => undefined)
        if (stored) await markWordKnown(stored.id)
      }
      onClose()
    } finally {
      setApplying(false)
    }
  }

  return (
    <div className="guide-backdrop" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <section className="first-run-guide placement-modal" role="dialog" aria-modal="true" aria-labelledby="placement-title">
        <button ref={closeBtn} type="button" className="guide-close" aria-label="关闭快速定级" onClick={onClose}><X size={18} aria-hidden="true" /></button>
        <span className="guide-kicker"><Compass size={13} aria-hidden="true" /> 90 秒词汇量摸底定级</span>
        <h2 id="placement-title">{result ? '定级完成' : `第 ${step + 1} / ${PLACEMENT_ITEMS.length} 词`}</h2>
        {!result && item ? (
          <div className="placement-body">
            <p className="placement-word" lang="en">{item.word}</p>
            <p className="muted">{item.phonetic}</p>
            <div className="options mt14">
              {choices.map((option) => (
                <button key={option} type="button" className="option" onClick={() => pick(option)}>{option}</button>
              ))}
            </div>
            <button type="button" className="btn btn-ghost mt14" onClick={() => pick(null)}>不认识 / 跳过</button>
          </div>
        ) : result ? (
          <div className="placement-result">
            <p><strong>推荐路线：{LEARNING_TRACKS[result.recommendedTrack].label}</strong>（正确率 {result.accuracy}%）</p>
            <p className="muted mt8">{result.summary}</p>
            <div className="guide-actions mt14">
              <button type="button" className="btn btn-ghost" onClick={onClose}>暂不切换</button>
              <button type="button" className="btn btn-primary" disabled={applying} onClick={() => void applyResult()}>
                {applying ? '正在应用…' : `切换到${LEARNING_TRACKS[result.recommendedTrack].shortLabel}并标熟 ${result.knownWords.length} 词`}
              </button>
            </div>
          </div>
        ) : null}
      </section>
    </div>
  )
}
