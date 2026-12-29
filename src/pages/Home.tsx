import { ArrowRight, Check, ChevronRight, ClipboardList, Compass, History, Map, Play, Route } from 'lucide-react'
import { lazy, Suspense, useState, type CSSProperties } from 'react'
import { readLastBackupAt } from '../store/preferences'
import { useDecks } from '../store/deckStore'
const PlacementModal = lazy(() => import('../components/onboarding/PlacementModal'))
import { useUI, type VocabPlan } from '../store/gameStore'
import { useProgress } from '../store/progressStore'
import { LEARNING_TRACKS, MODULE_META, TRACK_MODULE_FOCUS, type LearningTrack, type ModuleKey } from '../types'
import { LEARNING_SCENES } from '../data/learningScenes'
import { isModuleAvailable } from '../data/curriculum'
import { MODULE_ICONS } from '../components/ui/moduleIcons'
import ProgressionPanel from '../components/dashboard/ProgressionPanel'
import ResponsiveSceneImage from '../components/ui/ResponsiveSceneImage'
import WorldMap from '../components/game/WorldMap'
import CurriculumMap from '../components/dashboard/CurriculumMap'
import { CHAPTERS, chapterView } from '../engine/chapters'
import { useNow } from '../hooks/useNow'
import { usePageAnchor } from '../hooks/usePageAnchor'
import { dayKey } from '../engine/forget'
import './Home.css'

const TRACK_ORDER: LearningTrack[] = ['primary', 'middle-high', 'advanced', 'cet']
const MODES = [
  { id: 'mixed', name: '混合', description: '认词、听音和拼写交替练习' },
  { id: 'meaning', name: '认词', description: '看英文单词，选出对应的释义' },
  { id: 'spelling', name: '拼写', description: '根据中文释义，写出英文单词' }
] as const

function PracticeLauncher({ track, plan }: { track: LearningTrack; plan: VocabPlan }) {
  const setPlan = useUI(s => s.setVocabPlan)
  const go = useUI(s => s.go)
  const mode = MODES.find(option => option.id === plan.mode)!
  return <article className="practice-launcher" aria-labelledby="mission-title">
    <div className="quest-card">
      <ResponsiveSceneImage assetStem="neon-harbor-quest" eager sizes="(max-width: 900px) 100vw, (max-width: 1360px) 64vw, 850px" alt="戴耳机的小狐狸站在夜色港湾，准备展开英语词汇探险" />
      <div className="quest-copy">
        <span><Compass size={17} aria-hidden />{LEARNING_TRACKS[track].label} · 微光港</span>
        <h1 id="mission-title">词汇探险</h1>
        <p>{mode.description}</p>
        <button className="btn quest-start" onClick={() => go('vocab')}>
          <Play size={16} fill="currentColor" aria-hidden />开始{plan.mode === 'mixed' ? '练习' : mode.name} · {plan.size} 题
        </button>
      </div>
    </div>
    <div className="round-options">
      <div role="group" aria-label="每轮题量"><span>题量</span>
        {([5, 10, 30] as const).map(size => <button key={size} aria-pressed={plan.size === size} onClick={() => setPlan({ ...plan, size })}>{size} 题</button>)}
      </div>
      <div role="group" aria-label="词汇题型"><span>题型</span>
        {MODES.map(({ id, name }) => <button key={id} aria-pressed={plan.mode === id} onClick={() => setPlan({ ...plan, mode: id })}>{name}</button>)}
      </div>
    </div>
  </article>
}

export default function Home() {
  usePageAnchor('home')
  const go = useUI(s => s.go)
  const reviewDue = useUI(s => s.reviewDue)
  const plan = useUI(s => s.vocabPlan)
  const track = useUI(s => s.track)
  const setTrack = useUI(s => s.setTrack)
  const planet = useProgress(s => s.planet)
  const storedDaily = useProgress(s => s.daily)
  const progress = useProgress(s => s.progress)
  const userWords = useProgress(s => s.userWords)
  const durableStorage = useProgress(s => s.durableStorage)
  const activeDeckId = useDecks(s => s.activeDeckId)
  const listDecks = useDecks(s => s.listDecks)
  const [placementOpen, setPlacementOpen] = useState(false)
  const activeDeck = activeDeckId !== 'track-default' ? listDecks().find((d) => d.id === activeDeckId) : null
  const now = useNow()
  const lastBackupAt = readLastBackupAt()
  const showBackupHint = durableStorage === false && userWords.length >= 10 && (!lastBackupAt || now - lastBackupAt > 5 * 86_400_000)
  const daily = storedDaily?.date === dayKey(now) ? storedDaily : null
  const xpToday = daily?.xp ?? 0
  const goal = planet?.dailyGoal ?? 100
  const pct = Math.min(100, Math.floor(xpToday / Math.max(goal, 1) * 100))
  const dueWords = new Set(userWords.filter(word => word.nextReview <= now).map(word => word.wordId)).size
  const mistakeCount = progress?.mistakes?.length ?? 0
  const radar = progress?.radar
  const available = LEARNING_SCENES.map(scene => scene.module).filter(key => isModuleAvailable(track, key))
  const completed = available.filter(key => daily?.modules[key]).length
  const weakest = available.reduce((low, key) => (radar?.[key] ?? 0) < (radar?.[low] ?? 0) ? key : low, 'vocab')
  const journey: [ModuleKey, number][] = [['vocab', 5], ['listening', 1], [available.includes('sentence') ? 'sentence' : 'grammar', 3]]
  const mapChapters = chapterView(CHAPTERS, progress?.chapterStars ?? {}, key => available.includes(key), track)
  const lit = mapChapters.filter(chapter => chapter.available && chapter.stars > 0).length

  return <div className="adventure-home">
    <section className="track-switcher" aria-label="选择学习阶段">
      <span><Route size={18} aria-hidden />学习路线</span>
      <div className="track-options">{TRACK_ORDER.map(key => (
        <button key={key} className="track-option" aria-pressed={track === key} onClick={() => setTrack(key)}>
          {LEARNING_TRACKS[key].shortLabel}
        </button>
      ))}</div>
      <button className="map-shortcut" onClick={() => go('home', 'route-map')}><Map size={17} aria-hidden />航线地图<ChevronRight size={15} aria-hidden /></button>
    </section>

    {activeDeck && <p className="bank-fallback" role="status">当前词书：<strong>{activeDeck.name}</strong>（{activeDeck.countLabel}）· 可在设置中随时切回标准词库</p>}
    {showBackupHint && <p className="bank-fallback" role="status">浏览器未授予持久存储保护，建议在「设置」中导出备份或启用 WebDAV / Gist 同步以防记录被清理。</p>}
    <div className="mission-layout">
      <PracticeLauncher track={track} plan={plan} />
      <section className="journey-panel" aria-labelledby="journey-title">
        <div className="journey-heading">
          <div><h2 id="journey-title">今日旅程</h2><p>{xpToday} / {goal} XP <span>{pct >= 100 ? '今日目标已完成' : `再获得 ${goal - xpToday} XP`}</span></p></div>
          <div className="progress-ring" style={{ '--progress': `${pct * 3.6}deg` } as CSSProperties}><b>{pct}%</b></div>
        </div>
        <div className="journey-track">{journey.map(([key, target]) => {
          const count = daily?.modules[key] ?? 0
          const complete = count >= target
          const Icon = complete ? Check : MODULE_ICONS[key]
          return <button key={key} className={`journey-step ${complete ? 'complete' : ''}`} onClick={() => go(key)}>
            <Icon size={18} aria-hidden /><span>{MODULE_META[key].name.split('·')[0]}练习</span>
            <small>{complete ? '已完成' : `${count} / ${target}`}</small><ChevronRight size={16} aria-hidden />
          </button>
        })}</div>
        <div className="review-actions">
          <button disabled={!dueWords} onClick={reviewDue} aria-describedby={dueWords ? 'due-note' : undefined}>
            <History size={17} aria-hidden />{dueWords ? '开始复习' : '待复习'}<b>{dueWords}</b>
          </button>
          <button onClick={() => go('mistakes')}><ClipboardList size={17} aria-hidden />错题本<b>{mistakeCount}</b></button>
        </div>
        {dueWords > 0 && <p className="due-note" id="due-note"><span>{dueWords} 张记忆卡正在等你</span>，本轮复习 {Math.min(plan.size, dueWords)} 个。各路线共用复习队列。</p>}
      </section>
    </div>

    <div className="learning-section-heading" id="training-ground" tabIndex={-1}>
      <h2>训练场</h2><span>{completed}/{available.length} 今日已探索</span>
      {available.some(key => radar?.[key]) && <button className="focus-link" onClick={() => go(weakest)}>今日补强 · {MODULE_META[weakest].name.split('·')[0]} <ArrowRight size={16} aria-hidden /></button>}
    </div>
    <section className="learning-scenes" aria-label="英语学习模块">
      {LEARNING_SCENES.map(({ module: key, title, visual }) => {
        const meta = MODULE_META[key]
        const mastery = radar?.[key] ?? 0
        const Icon = MODULE_ICONS[key]
        const open = available.includes(key)
        return <button key={key} type="button" disabled={!open} className="scene-card" onClick={() => go(key)}>
          <ResponsiveSceneImage className="scene-visual" assetStem={visual} sizes="(max-width: 800px) 50vw, (max-width: 1360px) 33vw, 430px" alt={`${title}学习场景插画`} />
          <span className="scene-icon"><Icon size={17} aria-hidden />{meta.name.split('·')[0]}</span>
          <span className="scene-copy"><strong>{title}</strong><small>{open ? TRACK_MODULE_FOCUS[track][key] : '此路线暂未开放'}</small></span>
          {open && <span className="scene-progress"><span className="sr-only">练习进度</span><i><i style={{ width: `${mastery}%` }} /></i>{mastery}%</span>}
        </button>
      })}
    </section>

    <div className="learning-section-heading" id="route-map" tabIndex={-1}>
      <h2>航线地图</h2><span>{lit}/{available.length} 已点亮 · 星尘 {progress?.stardust ?? 0}</span>
    </div>
    <WorldMap chapters={mapChapters} onEnter={chapter => go(chapter.module)} />
    <ProgressionPanel />
    <CurriculumMap />
    {placementOpen && <Suspense fallback={null}><PlacementModal onClose={() => setPlacementOpen(false)} /></Suspense>}
  </div>
}
