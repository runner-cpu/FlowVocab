import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { ArrowRight, ChevronDown, ClipboardList, Download, RotateCcw, Trash2 } from 'lucide-react'
import { exportMistakesToAnkiTsv } from '../../engine/deckImport'
import { useProgress } from '../../store/progressStore'
import { useUI } from '../../store/gameStore'
import { LEARNING_TRACKS, MODULE_META, type MistakeRecord, type VocabMode } from '../../types'
import { tracksForMistake } from '../../data/curriculum'
import { ERROR_TAG_LABELS, type ErrorTag } from '../../engine/errorRouting'
import { summarizeMistakes } from '../../engine/mistakes'

/** 列表默认只展开最近几条：错题本的作用是提醒，不是把成长页撑成一张长表。 */
const VISIBLE = 5

const relativeDay = (ts: number, now: number): string => {
  // 按本地日期显示，避免跨午夜或夏令时把昨天的题标成今天。
  const day = (date: Date) => Date.UTC(date.getFullYear(), date.getMonth(), date.getDate())
  const days = (day(new Date(now)) - day(new Date(ts))) / 86400000
  if (days <= 0) return '今天'
  if (days === 1) return '昨天'
  if (days < 7) return `${days} 天前`
  const date = new Date(ts)
  return `${date.getMonth() + 1}-${String(date.getDate()).padStart(2, '0')}`
}

function retryMode(record: MistakeRecord): VocabMode {
  if (record.tag === 'spelling') return 'spelling'
  if (record.tag === 'listening-detail') return 'listening'
  return 'meaning'
}

/** 首页错题本与学习数据中的回顾卡共享记录和重练行为。 */
export default function MistakeReview() {
  const progress = useProgress(state => state.progress)
  const clearMistake = useProgress(state => state.clearMistake)
  const go = useUI(state => state.go)
  const track = useUI(state => state.track)
  const switchPanel = useRef<HTMLDivElement>(null)
  const switchTrigger = useRef<HTMLButtonElement | null>(null)
  const [expanded, setExpanded] = useState(false)
  const [answerId, setAnswerId] = useState<string | null>(null)
  const [switchId, setSwitchId] = useState<string | null>(null)
  const title = useId()
  const now = Date.now()
  const records = useMemo(() => (progress?.mistakes ?? []).map(record => {
    // 旧版选义题也可能标为拼写。用已保存的答案区分，保留原始备份。
    if (record.module === 'vocab' && record.tag === 'spelling' && record.correctAnswer &&
        record.correctAnswer.trim().toLowerCase() !== record.prompt.trim().toLowerCase()) {
      return { ...record, tag: 'word-choice' as const }
    }
    return record
  }), [progress?.mistakes])
  const summary = useMemo(() => summarizeMistakes(records), [records])
  const visible = expanded ? records : records.slice(0, VISIBLE)
  const frequent = records.find(item => item.module === summary.byModule[0]?.module)
  const pending = records.find(item => item.id === switchId)
  const destination = pending && tracksForMistake(pending.module, pending.contentId)[0]

  useEffect(() => {
    if (switchId) switchPanel.current?.querySelector('button')?.focus()
  }, [switchId])

  function cancelSwitch() {
    setSwitchId(null)
    switchTrigger.current?.focus()
  }

  function reviewRecord(record: MistakeRecord, trigger: HTMLButtonElement) {
    const state = useUI.getState()
    if (record.module === 'vocab') state.reviewWord(record.contentId, undefined, retryMode(record))
    else if (tracksForMistake(record.module, record.contentId).includes(track)) state.reviewMistake(record.module, record.contentId)
    else {
      switchTrigger.current = trigger
      if (record.id === switchId) switchPanel.current?.querySelector('button')?.focus()
      else setSwitchId(record.id)
    }
  }

  if (records.length === 0) {
    return (
      <section className="card mistake-card" aria-labelledby={title}>
        <div className="card-title" id={title}><ClipboardList size={16} aria-hidden="true" /> 错题回顾 <span className="chart-hint">答错会自动收进这里</span></div>
        <p className="muted mistake-empty">还没有错题。答错后可以在这里查看答案，也可以直接重练。</p>
        <div className="mistake-actions">
          <button className="btn btn-ghost" onClick={() => go('vocab')}>去练一轮 <ArrowRight size={15} aria-hidden="true" /></button>
        </div>
      </section>
    )
  }

  return (
    <section className="card mistake-card" aria-labelledby={title}>
      <div className="card-title" id={title}>
        <ClipboardList size={16} aria-hidden="true" /> 错题回顾
        <span className="chart-hint">{summary.total} 条待回看</span>
      </div>
      <p className="muted mistake-intro">
        点题目重练，答对后自动移出。
        {summary.topTags.map(({ tag, count }, index) => (
          <span key={tag}>{index > 0 ? ' · ' : ' '}{ERROR_TAG_LABELS[tag as ErrorTag] ?? '其他'} {count}</span>
        ))}
      </p>
      <ul className="mistake-list">
        {visible.map((record) => {
          const meta = MODULE_META[record.module]
          const showing = answerId === record.id
          const canReveal = !!(record.chosen || record.correctAnswer || record.explain)
          return (
            <li className="mistake-row" key={record.id}>
              <button
                className="mistake-main"
                onClick={event => reviewRecord(record, event.currentTarget)}
              >
                <span className="sr-only">回到{meta.name.split('·')[0]}重练</span>
                <span className="mistake-module" style={{ background: meta.color }} aria-hidden="true" />
                <span className="mistake-copy">
                  <strong>{record.prompt}</strong>
                  <small>
                    {meta.name.split('·')[0]} · {ERROR_TAG_LABELS[record.tag as ErrorTag] ?? '其他'} · 错 {record.count} 次 · {relativeDay(record.lastAt, now)}
                  </small>
                </span>
                <ArrowRight size={15} aria-hidden="true" />
              </button>
              {canReveal && <button className="mistake-reveal" aria-expanded={showing}
                aria-label={`${showing ? '收起答案' : '回看答案'} · ${record.prompt}`}
                onClick={() => setAnswerId(showing ? null : record.id)}>
                {showing ? '收起' : '答案'}<ChevronDown size={14} aria-hidden />
              </button>}
              <button
                className="mistake-dismiss"
                onClick={() => void clearMistake(record.module, record.contentId)}
                aria-label={`把「${record.prompt}」移出错题本`}
                title="我已经会了"
              >
                <Trash2 size={14} aria-hidden="true" />
              </button>
              {showing && <dl className="mistake-answers">
                {record.chosen && <><dt>上次作答</dt><dd>{record.chosen}</dd></>}
                {record.correctAnswer && <><dt>正确答案</dt><dd>{record.correctAnswer}</dd></>}
                {record.explain && <><dt>说明</dt><dd>{record.explain}</dd></>}
              </dl>}
            </li>
          )
        })}
      </ul>
      {pending && <div className="mistake-switch" role="status" ref={switchPanel}
        onKeyDown={event => { if (event.key === 'Escape') cancelSwitch() }}>
        <p>{destination ? `「${pending.prompt}」在其他路线中。切换后会保留学习记录。` : '当前版本没有收录这道题，可以回看已保存的答案。'}</p>
        {destination && <button className="btn btn-primary" onClick={() => {
          useUI.getState().setTrack(destination)
          useUI.getState().reviewMistake(pending.module, pending.contentId)
        }}>切换到{LEARNING_TRACKS[destination].label}并重练</button>}
        <button className="btn btn-ghost" onClick={cancelSwitch}>取消</button>
      </div>}
      <div className="mistake-actions">
        {records.length > VISIBLE && (
          <button className="btn btn-ghost" aria-expanded={expanded} onClick={() => setExpanded((value) => !value)}>
            {expanded ? '收起' : `查看全部 ${records.length} 条`}
          </button>
        )}
        <button className="btn btn-ghost" onClick={() => {
          const blob = new Blob([exportMistakesToAnkiTsv(records)], { type: 'text/tab-separated-values;charset=utf-8' })
          const url = URL.createObjectURL(blob)
          const link = document.createElement('a')
          link.href = url
          link.download = `flowvocab-mistakes-anki-${new Date().toISOString().slice(0, 10)}.tsv`
          link.click()
          URL.revokeObjectURL(url)
        }}><Download size={15} aria-hidden />导出 Anki</button>
        {frequent && <button className="btn btn-ghost" onClick={event => reviewRecord(frequent, event.currentTarget)}>
          <RotateCcw size={15} aria-hidden />重练{MODULE_META[frequent.module].name.split('·')[0]}错题
        </button>}
      </div>
    </section>
  )
}
