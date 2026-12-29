import { lazy, Suspense, useEffect } from 'react'
import { useProgress } from '../store/progressStore'
import { useUI } from '../store/gameStore'
import { LEARNING_TRACKS, MODULE_META, TRACK_MODULE_FOCUS, type ModuleKey } from '../types'
import { isModuleAvailable } from '../data/curriculum'
import { MODULE_ICONS } from '../components/ui/moduleIcons'
import ChapterShell from '../components/game/ChapterShell'

const VocabGame = lazy(() => import('../components/modules/vocab/VocabGame'))
const GrammarGame = lazy(() => import('../components/modules/grammar/GrammarGame'))
const SentenceGame = lazy(() => import('../components/modules/sentence/SentenceGame'))
const ListeningGame = lazy(() => import('../components/modules/listening/ListeningGame'))
const WritingGame = lazy(() => import('../components/modules/writing/WritingGame'))
const ReadingGame = lazy(() => import('../components/modules/reading/ReadingGame'))

export default function ModulePage({ module }: { module: ModuleKey }) {
  const startSession = useProgress((s) => s.startSession)
  const finishSession = useProgress((s) => s.finishSession)
  const session = useProgress((s) => s.session)
  const go = useUI((s) => s.go)
  const track = useUI((s) => s.track)
  const plan = useUI(s => s.vocabPlan)
  const dueOnly = useUI(s => s.dueOnly)
  const meta = MODULE_META[module]
  const ModuleIcon = MODULE_ICONS[module]
  const available = isModuleAvailable(track, module)

  useEffect(() => {
    if (available) startSession(module)
    return () => {
      finishSession()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [module, available])

  const render = () => {
    switch (module) {
      case 'vocab': return <VocabGame roundSize={plan.size} mode={plan.mode} dueOnly={dueOnly} />
      case 'grammar': return <GrammarGame />
      case 'sentence': return <SentenceGame />
      case 'listening': return <ListeningGame />
      case 'writing': return <WritingGame />
      case 'reading': return <ReadingGame />
    }
  }

  if (!available) return <div className="module-shell"><div className="module-context"><button className="back-link" onClick={() => go('home')}>← 返回学习舱</button></div><div className="card" role="status"><h1>此模块尚未对当前路线开放</h1><p>切换学习路线后可进入相应训练。</p><button className="btn btn-primary" onClick={() => go('home')}>切换路线</button></div></div>
  return <div className="module-shell">
    <div className="module-context">
      <button className="back-link" onClick={() => go('home')}>← 返回学习舱</button>
      <div className="module-context-title"><span><ModuleIcon size={18} aria-hidden /></span><div><h1>{meta.name}</h1><small>{dueOnly ? '到期复习 · 全部路线' : `${LEARNING_TRACKS[track].shortLabel} · ${TRACK_MODULE_FOCUS[track][module]}`}</small></div></div>
      <div className="module-context-stats"><span>本轮 {session.total} 题</span><span>正确率 {session.total ? Math.round(session.correct / session.total * 100) : 0}%</span></div>
    </div>
    <ChapterShell module={module} inlineSummary={module === 'vocab'}>
      <Suspense fallback={<div className="card bank-progress" role="status">正在准备{meta.name}…</div>}>
        {render()}
      </Suspense>
    </ChapterShell>
  </div>
}
