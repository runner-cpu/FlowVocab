import { lazy, Suspense, useEffect } from 'react'
import { Sprout } from 'lucide-react'
import { useProgress } from './store/progressStore'
import './hooks/useInstallPrompt'
import { parseHashRoute, useUI, type PageKey } from './store/gameStore'
import { useDecks } from './store/deckStore'
import { db } from './store/db'
import TopBar from './components/layout/TopBar'
import FeedbackFx from './components/game/FeedbackFx'
import HarborBackdrop from './components/game/HarborBackdrop'
import Home from './pages/Home'
const Mistakes = lazy(() => import('./pages/Mistakes'))
const Dashboard = lazy(() => import('./pages/Dashboard'))
const ModulePage = lazy(() => import('./pages/ModulePage'))
import { SaveStatus } from './components/dashboard/ProgressionPanel'
import FirstRunGuide from './components/onboarding/FirstRunGuide'
import UpdateBanner from './components/system/UpdateBanner'
import type { ModuleKey } from './types'

const MODULE_KEYS: readonly ModuleKey[] = ['vocab', 'grammar', 'sentence', 'listening', 'writing', 'reading']
const isModulePage = (page: PageKey): page is ModuleKey => MODULE_KEYS.includes(page as ModuleKey)
const PAGE_LABELS: Record<PageKey, string> = {
  home: '首页', dashboard: '学习数据', mistakes: '错题本', vocab: '词汇训练', grammar: '语法训练',
  sentence: '句子训练', listening: '听力训练', writing: '写作训练', reading: '阅读训练', 'not-found': '未找到页面'
}

export default function App() {
  const ready = useProgress((s) => s.ready)
  const init = useProgress((s) => s.init)
  const initError = useProgress((s) => s.initError)
  const retryInit = useProgress((s) => s.retryInit)
  const page = useUI((s) => s.page)
  useEffect(() => {
    const main = document.getElementById('main-content')
    if (useUI.getState().anchor || main?.contains(document.activeElement)) return
    main?.focus()
  }, [page])

  useEffect(() => {
    init()
  }, [init])

  useEffect(() => {
    if (!ready || typeof window === 'undefined') return
    const { query } = parseHashRoute(window.location.hash)
    if (query.deck) {
      void useDecks.getState().initDecks().then(() => useDecks.getState().selectDeck(query.deck!))
    }
    if (query.collect) {
      const target = query.collect.toLowerCase()
      void db.wordBank.where('word').equals(target).first().then((found) => {
        const wordId = found?.id ?? `collected-${target}`
        return useProgress.getState().collectWord(wordId)
      }).catch(() => undefined)
    }
  }, [ready, page])

  if (!ready && initError) {
    return <div className="loading" role="alert" aria-live="assertive"><p>{initError}</p><button className="btn btn-primary" onClick={() => void retryInit()}>重试</button></div>
  }

  if (!ready) {
    return <div className="loading" role="status" aria-live="polite"><Sprout size={16} aria-hidden /> 正在唤醒微光港……</div>
  }

  const isModule = isModulePage(page)

  return (
    <div className={isModule ? 'app app-practice' : 'app'}>
      <a className="skip-link" href="#main-content" onClick={event => { event.preventDefault(); document.getElementById('main-content')?.focus() }}>跳到主要内容</a>
      <HarborBackdrop quiet={isModule || page === 'home'} />
      <TopBar />
      <main className={isModule ? 'main main-practice' : 'main'} id="main-content" tabIndex={-1}>
        <p className="sr-only" role="status" aria-live="polite">已进入{PAGE_LABELS[page]}</p>
        <SaveStatus />
        <Suspense fallback={<div className="loading route-loading" role="status">正在加载航线…</div>}>
          {page === 'home' && <Home />}
          {page === 'dashboard' && <Dashboard />}
          {page === 'mistakes' && <Mistakes />}
          {isModule && <ModulePage module={page} />}
        </Suspense>
        {page === 'not-found' && <section className="not-found card"><span className="guide-kicker">FLOWVOCAB LOST SIGNAL</span><h1>这条航线不存在</h1><p className="muted">链接可能已经改变，返回学习舱可以继续你的离线进度。</p><button className="btn btn-primary" onClick={() => useUI.getState().go('home')}>返回学习舱</button></section>}
      </main>
      <FeedbackFx />
      <FirstRunGuide />
      <UpdateBanner deferred={isModule} />
    </div>
  )
}
