import { type CSSProperties, useEffect, useRef, useState } from 'react'
import { Check, CheckCheck, Volume2, X } from 'lucide-react'
import { useProgress } from '../../../store/progressStore'
import { ensureWordLevels, getWordPool, reviewLevels, wordBankFallbackMessage } from '../../../store/wordBank'
import { vocabLevelsForTrack } from '../../../data/curriculum'
import { createVocabQuestion, hasPronunciation, isVocabAnswerCorrect, speakWord, vocabModeAt } from '../../../engine/vocabRound'
import { levelFromXp } from '../../../engine/progression'
import { SoundBank } from '../../../engine/audio'
import { ignoreQuizKey } from '../../../hooks/useOptionKeyboard'
import { elapsedSince } from '../../../engine/sessionTiming'
import { dueReviewIds, orderReviewCandidates } from '../../../engine/reviewQueue'
import { consumeRetry, reserveRetry } from '../../../engine/retrySlots'
import { ACHIEVEMENTS } from '../../../store/progressModel'
import { useUI, type VocabPlan } from '../../../store/gameStore'
import { useDecks } from '../../../store/deckStore'
import { isLeechCard } from '../../../engine/fsrs'
import type { VocabQuestion, Word, WordBankProgress } from '../../../types'
import GameHud from '../../game/GameHud'
import FlowGuide, { type GuideState } from '../../game/FlowGuide'
import AnswerHint from '../../game/AnswerHint'
import RoundSummary, { type RoundResult } from '../../game/RoundSummary'
import { useChapterResult } from '../../game/ChapterShell'
import ErrorCard from '../../game/ErrorCard'
import WordPicture from '../../ui/WordPicture'
import { wordPictureFor } from '../../../data/wordPictures'
import { PICTURE_MEANINGS, pictureLesson, picturePool } from '../../../data/pictureLessons'
import { inferErrorTag } from '../../../engine/errorRouting'
import { formatMeaning } from '../../../engine/meaning'
import '../../game/VocabMission.css'

interface VocabGameProps {
  words?: Word[]
  roundSize?: number
  mode?: VocabPlan['mode']
  dueOnly?: boolean
  random?: () => number
  loadLevels?: typeof ensureWordLevels
}
const MODE_NAMES = { meaning: '释义导航', listening: '听音寻踪', spelling: '拼写补给' }

export default function VocabGame({ words, roundSize = 30, mode = 'mixed', dueOnly = false, random = Math.random, loadLevels = ensureWordLevels }: VocabGameProps = {}) {
  const userWords = useProgress(s => s.userWords)
  const combo = useProgress(s => s.combo)
  const profile = useProgress(s => s.profile)
  const saveError = useProgress(s => s.saveError)
  const track = useUI(s => s.track)
  const activeDeckId = useDecks(s => s.activeDeckId)
  const customPool = useRef<Word[] | null>(null)
  const reviewWordId = useUI(s => s.reviewWordId)
  const reviewWordLevel = useUI(s => s.reviewWordLevel)
  const reviewWordMode = useUI(s => s.reviewWordMode)
  const limit = Math.max(1, Math.floor(roundSize))
  const dueQueue = useRef<Word[]>([])
  const reviewPool = useRef<Word[]>([])
  const [target, setTarget] = useState(limit)
  const [cleared, setCleared] = useState(false)
  const [question, setQuestion] = useState<VocabQuestion | null>(null)
  const [index, setIndex] = useState(0)
  const [picked, setPicked] = useState<string | null>(null)
  const [spelling, setSpelling] = useState('')
  const [persisted, setPersisted] = useState(false)
  const [guide, setGuide] = useState<GuideState>('idle')
  const [stats, setStats] = useState({ total: 0, correct: 0, maxCombo: 0 })
  const [result, setResult] = useState<RoundResult | null>(null)
  const [restarting, setRestarting] = useState(false)
  const [bank, setBank] = useState<WordBankProgress>({ phase: 'download', loaded: 0, total: 0 })
  const [fallback, setFallback] = useState('')
  const [speechMessage, setSpeechMessage] = useState('')
  const [empty, setEmpty] = useState(false)
  const [loadAttempt, setLoadAttempt] = useState(0)
  const [loadError, setLoadError] = useState('')
  const [wrongAnswer, setWrongAnswer] = useState<{ tag: ReturnType<typeof inferErrorTag>; chosen: string } | null>(null)
  const [skipping, setSkipping] = useState(false)
  const chapterResult = useChapterResult()
  const loadedPools = useRef<Awaited<ReturnType<typeof ensureWordLevels>> | null>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const continueButton = useRef<HTMLButtonElement>(null)
  const spellingInput = useRef<HTMLInputElement>(null)
  const used = useRef(new Set<string>())
  const missedWords = useRef(new Map<string, Word>())
  const skippedCount = useRef(0)
  const locked = useRef(false)
  const advancing = useRef(false)
  const pending = useRef<{ wordId: string; total: number; correct: boolean; level: number } | null>(null)
  const timer = useRef(performance.now())
  const requeued = useRef(new Set<string>())
  const hintUsed = useRef(false)
  const requeueAt = useRef(new Map<number, string>())
  const randomSource = useRef(random)
  const baseline = useRef({ xp: profile?.totalXp ?? 0, achievements: profile?.unlockedAchievements ?? [], claims: profile?.claimedQuestDates ?? [] })

  function pickWord(nextIndex: number, pool: Word[]) {
    if (dueOnly) return dueQueue.current[nextIndex]
    const state = useProgress.getState()
    const requestedWordId = nextIndex === 0 ? reviewWordId : null
    if (!pool.length || (requestedWordId && !pool.some(word => word.id === requestedWordId || word.word === requestedWordId))) return undefined
    const reserved = new Set(requeueAt.current.values())
    const available = pool.filter(word => !reserved.has(word.id))
    const fresh = available.filter(word => !used.current.has(word.id))
    const candidates = orderReviewCandidates(fresh.length ? fresh : available.length ? available : pool, state.userWords, Date.now(), randomSource.current, requestedWordId)
    const consumed = consumeRetry(requeueAt.current, nextIndex)
    const requeuedWord = consumed.wordId
    const word = requeuedWord ? pool.find((candidate) => candidate.id === requeuedWord) ?? candidates[0] : candidates[0]
    requeueAt.current = consumed.slots
    if (requestedWordId && word && (word.id === requestedWordId || word.word === requestedWordId)) useUI.getState().consumeReviewWord()
    used.current.add(word.id)
    return word
  }

  function loadQuestion(nextIndex: number) {
    const levels = vocabLevelsForTrack(track, useProgress.getState().difficulty.level, reviewWordLevel)
    const useReviewPool = dueOnly || (nextIndex === 0 && !!reviewWordId)
    const pool = useReviewPool ? reviewPool.current : words ?? customPool.current ?? levels.flatMap(level => loadedPools.current?.[level] ?? getWordPool(level))
    const choices = track === 'primary' && !customPool.current ? picturePool(pool) : pool
    const selected = pickWord(nextIndex, useReviewPool ? pool : choices)
    const word = useReviewPool && selected && track === 'primary' ? pictureLesson(selected) ?? selected : selected
    if (!word) {
      if (reviewWordId) setLoadError('未找到指定的词条，请联网后重新加载词库。')
      else if (track === 'primary') setLoadError('本机缺少小学图卡词条，请联网后重试加载第 1 档词库。')
      setQuestion(null)
      setEmpty(true)
      return
    }
    if (!dueOnly && useReviewPool && track === 'primary' && !choices.length) setTarget(1)
    const retryMode = !dueOnly && nextIndex === 0 && reviewWordId ? reviewWordMode : null
    const requested = retryMode ?? (mode === 'mixed' ? vocabModeAt(nextIndex, word, hasPronunciation()) : mode)
    setQuestion(createVocabQuestion(word, choices, requested, {
      random: randomSource.current,
      number: nextIndex + 1,
      fallbackMeanings: track === 'primary' ? PICTURE_MEANINGS : undefined,
    }))
    setIndex(nextIndex)
    setPicked(null)
    setSpelling('')
    setPersisted(false)
    setGuide('idle')
    setSpeechMessage('')
    setWrongAnswer(null)
    hintUsed.current = false
    pending.current = null
    timer.current = performance.now()
  }

  useEffect(() => {
    let active = true
    const currentProfile = useProgress.getState().profile
    setQuestion(null)
    setIndex(0)
    setPicked(null)
    setSpelling('')
    setPersisted(false)
    setGuide('idle')
    setResult(null)
    setStats({ total: 0, correct: 0, maxCombo: 0 })
    setEmpty(false)
    setCleared(false)
    setTarget(limit)
    setFallback('')
    dueQueue.current = []
    reviewPool.current = []
    missedWords.current.clear()
    skippedCount.current = 0
    setLoadError('')
    setSpeechMessage('')
    hintUsed.current = false
    setBank({ phase: 'download', loaded: 0, total: 0 })
    used.current.clear()
    requeued.current.clear()
    requeueAt.current.clear()
    pending.current = null
    loadedPools.current = null
    customPool.current = null
    baseline.current = { xp: currentProfile?.totalXp ?? 0, achievements: currentProfile?.unlockedAchievements ?? [], claims: currentProfile?.claimedQuestDates ?? [] }
    const state = useProgress.getState()
    const dueIds = dueOnly ? dueReviewIds(state.userWords, Date.now(), limit) : []
    async function prepare() {
      if (dueOnly && !dueIds.length) {
        setCleared(true)
        return
      }
      if (!words) {
        const levels = vocabLevelsForTrack(track, state.difficulty.level, reviewWordLevel)
        let required = levels
        if (dueOnly) required = await reviewLevels(dueIds)
        else if (reviewWordId && reviewWordLevel === null) {
          const extra = await reviewLevels([reviewWordId])
          required = [...new Set([...levels, ...extra])]
        }
        if (!active) return
        const loaded = await loadLevels(required, progress => { if (active) setBank(progress) })
        if (!active) return
        loadedPools.current = loaded
        setFallback(wordBankFallbackMessage())
      }
      if (!words && !dueOnly && activeDeckId !== 'track-default') {
        await useDecks.getState().initDecks()
        const deckWords = await useDecks.getState().getDeckWords(activeDeckId, loadedPools.current)
        if (!active) return
        if (deckWords?.length) customPool.current = deckWords
      }
      if (dueOnly || reviewWordId) {
        const pool = words ?? Object.values(loadedPools.current ?? {}).flat()
        reviewPool.current = pool
        if (dueOnly) {
          const byId = new Map(pool.map(word => [word.id, word]))
          const queue = dueIds.flatMap(id => byId.get(id) ?? [])
          if (!queue.length) {
            setEmpty(true)
            setLoadError('本轮到期词暂未缓存，请联网重新加载。复习记录已保留。')
            return
          }
          if (queue.length < dueIds.length) setFallback(`本轮有 ${dueIds.length - queue.length} 个到期词未缓存，联网后可继续复习。`)
          dueQueue.current = queue
          setTarget(queue.length)
        }
      }
      loadQuestion(0)
    }
    void prepare().catch(() => {
      if (active) { setEmpty(true); setLoadError('词库暂时无法加载，请检查网络后重试。已保存的学习记录不会丢失。') }
    })
    return () => { active = false; if (hasPronunciation()) window.speechSynthesis.cancel() }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [words, track, activeDeckId, loadAttempt, dueOnly, limit, mode])

  useEffect(() => {
    locked.current = false
    advancing.current = false
    if (question?.mode === 'spelling') spellingInput.current?.focus()
    else heading.current?.focus()
    // 认词与听音题在非静音状态下自动播音，减少点击成本，提升心流连贯度。
    if (question && question.mode !== 'spelling' && !profile?.settings.zenMode && hasPronunciation()) {
      speakWord(question.word.word, profile?.settings.voiceRate)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [question])

  useEffect(() => {
    const submitted = pending.current
    if (!submitted || !userWords.some(word => word.wordId === submitted.wordId && word.total >= submitted.total)) return
    pending.current = null
    setPersisted(true)
    setStats(previous => ({ total: previous.total + 1, correct: previous.correct + (submitted.correct ? 1 : 0), maxCombo: Math.max(previous.maxCombo, combo.combo) }))
    setGuide(levelFromXp(profile?.totalXp ?? 0) > submitted.level ? 'level-up' : submitted.correct ? 'hit' : 'miss')
  }, [userWords, combo.combo, profile?.totalXp])

  useEffect(() => { if (persisted) continueButton.current?.focus() }, [persisted])

  function submit(value: string) {
    if (!question || locked.current || saveError || !value.trim()) return
    locked.current = true
    const state = useProgress.getState()
    const correct = isVocabAnswerCorrect(question, value)
    pending.current = { wordId: question.word.id, total: (state.userWords.find(word => word.wordId === question.word.id)?.total ?? 0) + 1, correct, level: levelFromXp(state.profile?.totalXp ?? 0) }
    setPicked(value)
    const correctAnswer = question.mode === 'spelling' ? question.word.word : question.options.find(option => option.correct)?.text
    const tag = inferErrorTag({ module: 'vocab', mode: question.mode, word: question.word.word, options: question.options, chosen: value, correctAnswer })
    setWrongAnswer(correct ? null : { tag, chosen: value })
    if (!correct) {
      missedWords.current.set(question.word.id, question.word)
    }
    if (!dueOnly && !correct && !requeued.current.has(question.word.id)) {
      requeued.current.add(question.word.id)
      requeueAt.current = reserveRetry(requeueAt.current, index, target, question.word.id, randomSource.current)
    }
    void state.answer({
      module: 'vocab',
      wordId: question.word.id,
      correct,
      timeMs: elapsedSince(timer.current, performance.now()),
      hintUsed: hintUsed.current,
      mistake: {
        module: 'vocab',
        contentId: question.word.id,
        prompt: question.word.word,
        chosen: value,
        correctAnswer,
        tag,
        explain: question.word.exampleCn || undefined
      }
    })
  }

  function finishRound(finalStats = stats) {
    const current = useProgress.getState().profile
    const rewards = ACHIEVEMENTS.filter(item => current?.unlockedAchievements.includes(item.id) && !baseline.current.achievements.includes(item.id)).map(item => item.title as string)
    if ((current?.claimedQuestDates ?? []).some(claim => claim.includes(':') && !baseline.current.claims.includes(claim))) rewards.push('每日任务 XP 奖励')
    const leveledUp = levelFromXp(current?.totalXp ?? 0) > levelFromXp(baseline.current.xp)
    if (leveledUp) rewards.push('探索者等级提升')
    setResult({
      ...finalStats,
      leveledUp,
      xp: (current?.totalXp ?? 0) - baseline.current.xp,
      rewards,
      missedIds: [...missedWords.current.keys()],
      skippedKnown: skippedCount.current
    })
    chapterResult.report(finalStats.total, finalStats.correct)
  }

  function advance() {
    if (!persisted || saveError || advancing.current) return
    advancing.current = true
    if (index + 1 >= target) finishRound()
    else loadQuestion(index + 1)
  }

  async function skipAsKnown() {
    if (!question || locked.current || skipping || saveError) return
    setSkipping(true)
    locked.current = true
    try {
      await useProgress.getState().markWordKnown(question.word.id)
      skippedCount.current += 1
      if (index + 1 >= target) finishRound()
      else loadQuestion(index + 1)
    } finally {
      setSkipping(false)
    }
  }

  function handleSpellingChange(nextValue: string) {
    if (question && nextValue.length > spelling.length && !profile?.settings.zenMode) {
      const charIndex = nextValue.length - 1
      const expected = question.word.word[charIndex]?.toLowerCase()
      const typed = nextValue[charIndex]?.toLowerCase()
      if (expected && typed === expected) SoundBank.key()
      else if (expected) SoundBank.keyError()
    }
    setSpelling(nextValue)
  }

  function revealWord() {
    if (!question || question.mode !== 'listening' || locked.current) return
    setQuestion({ ...question, mode: 'meaning', prompt: question.word.word })
  }

  function pronounce() {
    if (!question || speakWord(question.word.word, profile?.settings.voiceRate)) return
    setSpeechMessage(question.mode === 'listening' ? '浏览器暂不支持发音，听音题已自动改为释义题。' : '浏览器暂不支持发音。')
    revealWord()
  }

  // 使用 ref 稳定 window 监听，避免拼写每次击键都拆装全局键盘事件。
  const keyHandlerRef = useRef<(event: KeyboardEvent) => void>(() => {})
  keyHandlerRef.current = (event: KeyboardEvent) => {
    if (result || !question || ignoreQuizKey(event)) return
    const element = event.target instanceof HTMLElement ? event.target : null
    if (event.key === 'Enter' && persisted) {
      if (element?.closest('button') && element !== continueButton.current) return
      event.preventDefault()
      advance()
    } else if (/^[1-4]$/.test(event.key) && picked === null && question.mode !== 'spelling') {
      event.preventDefault()
      const option = question.options[Number(event.key) - 1]
      if (option) submit(option.text)
    } else if ((event.key === 'r' || event.key === 'R') && !event.ctrlKey && !event.metaKey && !event.altKey) {
      event.preventDefault()
      pronounce()
    } else if ((event.key === 'k' || event.key === 'K') && !event.ctrlKey && !event.metaKey && !event.altKey && picked === null && !dueOnly) {
      event.preventDefault()
      void skipAsKnown()
    }
  }

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => keyHandlerRef.current(event)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  async function restart() {
    if (restarting || useProgress.getState().saveError) return
    setRestarting(true)
    const state = useProgress.getState()
    await state.finishSession()
    await state.startSession('vocab')
    if (useProgress.getState().saveError) { setRestarting(false); return }
    chapterResult.resetRun()
    setLoadAttempt(attempt => attempt + 1)
    setRestarting(false)
  }

  function retryMissed() {
    const missed = [...missedWords.current.values()]
    if (!missed.length || restarting || saveError) return
    dueQueue.current = missed
    reviewPool.current = [...missed, ...reviewPool.current]
    used.current.clear()
    requeued.current.clear()
    requeueAt.current.clear()
    missedWords.current.clear()
    skippedCount.current = 0
    setResult(null)
    setStats({ total: 0, correct: 0, maxCombo: 0 })
    setTarget(missed.length)
    chapterResult.resetRun()
    const first = missed[0]
    const choicesPool = words ?? Object.values(loadedPools.current ?? {}).flat()
    const requested = mode === 'mixed' ? vocabModeAt(0, first, hasPronunciation()) : mode
    setQuestion(createVocabQuestion(first, choicesPool.length ? choicesPool : missed, requested, {
      random: randomSource.current,
      number: 1,
      fallbackMeanings: track === 'primary' ? PICTURE_MEANINGS : undefined,
    }))
    used.current.add(first.id)
    setIndex(0)
    setPicked(null)
    setSpelling('')
    setPersisted(false)
    setGuide('idle')
    setWrongAnswer(null)
    hintUsed.current = false
    pending.current = null
    timer.current = performance.now()
  }

  const goHome = () => useUI.getState().go('home')
  const done = dueOnly && result && !userWords.some(word => word.nextReview <= Date.now())
  const nextReview = question && persisted ? userWords.find(word => word.wordId === question.word.id)?.nextReview : null
  const percent = bank.total ? Math.min(100, Math.floor(bank.loaded / bank.total * 100)) : 0
  const answered = picked !== null
  const pictureStem = track === 'primary' && !customPool.current && question ? wordPictureFor(question.word.word) : null
  const isLeech = question ? isLeechCard(userWords.find(w => w.wordId === question.word.id)?.fsrs) : false
  const showPicture = !!pictureStem && (question?.mode !== 'listening' || answered)
  const spellingChars = question?.mode === 'spelling' ? question.word.word.split('') : []

  return <div className="quiz-panel vocab-mission">
    {!result && <GameHud module="vocab" />}
    {saveError && <div className="bank-fallback" role="alert"><p>{saveError}</p><button className="btn btn-ghost" onClick={() => void useProgress.getState().retrySave()}>重试保存</button></div>}
    {cleared ? <div className="card bank-progress" role="status">
      <h2>暂时没有到期的词</h2><button className="btn btn-primary" onClick={goHome}>返回学习舱</button>
    </div> : result ? <RoundSummary result={result} onRestart={done ? goHome : () => void restart()}
      onRetryMissed={result.missedIds?.length ? retryMissed : undefined}
      restartLabel={done ? '返回学习舱' : dueOnly ? '继续复习到期词' : undefined} busy={restarting || !!saveError} /> : !question ? <div className="card bank-progress" role="status">
      <h2>{empty ? '暂时没有可用词汇' : '正在准备词汇航程'}</h2>
      {empty && <><p role="alert">{loadError || fallback || '当前路线的词库未缓存，请联网后重试。'}</p><button className="btn btn-primary mt14" onClick={() => setLoadAttempt(attempt => attempt + 1)}>重试加载词库</button></>}
      {!empty && <><p>{bank.phase === 'import' ? '正在保存离线词库' : '正在下载词库'} · {bank.total ? percent + '%' : '等待文件信息'}</p><progress aria-label="词库准备进度" max={100} value={percent} /><p>已导入 {bank.phase === 'import' || bank.phase === 'ready' ? bank.loaded.toLocaleString() : 0} 个词</p><p className="muted">{bank.total ? '页面缓存完成后，可离线练习已保存的词。' : '下载大小未知，完成后将显示分批导入进度。网络不可用时仅能使用已缓存的 ECDICT 词库。'}</p></>}
    </div> : <>
      {fallback && <p className="bank-fallback" role="status">{fallback}</p>}
      <ol className="mission-route" style={{ '--stops': target, '--mobile-stops': target > 15 ? Math.ceil(target / 2) : target } as CSSProperties} aria-label={target + ' 站航线'}>{Array.from({ length: target }, (_, stop) => <li key={stop} className={(stop < index || (stop === index && persisted) ? 'reached ' : '') + ((stop + 1) % 10 === 0 ? 'boss-stop' : '')} aria-label={'第 ' + (stop + 1) + ' 站' + ((stop + 1) % 10 === 0 ? '，首领关' : '')} aria-current={stop === index ? 'step' : undefined}>{(stop + 1) % 10 === 0 && <span aria-hidden="true">BOSS</span>}</li>)}</ol>
      <p className="mission-route-caption"><span>第 {index + 1} / {target} 站</span>{target >= 10 && <span>每 10 站一次首领挑战</span>}</p>
      <section className={'card mission-card' + (question.boss ? ' is-boss' : '') + (showPicture ? ' has-picture' : '')}>
        <FlowGuide state={guide} />
        <div className="mission-topline">
          <span className="mission-eyebrow">{MODE_NAMES[question.mode]}</span>
          {question.boss && <span className="mission-boss">BOSS · 第 {index + 1} 站首领挑战</span>}
          {isLeech && <span className="mission-leech">高频易错 · 强化记忆</span>}
          {!answered && !dueOnly && (
            <button
              type="button"
              className="btn btn-ghost mission-skip"
              disabled={skipping || !!saveError}
              onClick={() => void skipAsKnown()}
              title="标记为已掌握并跳过（快捷键 K）"
            >
              <CheckCheck size={15} aria-hidden="true" /> 已掌握
            </button>
          )}
        </div>
        {showPicture && pictureStem
          ? <div className="word-stage has-art">
            <figure className="word-picture-card"><WordPicture assetStem={pictureStem} alt={question.mode === 'spelling' && !answered ? question.prompt : `${question.word.word} 的插画`} /><figcaption>{question.mode === 'meaning' || answered ? `看图认词 · ${question.word.word}` : '看图回想'}</figcaption></figure>
            <div className="word-display">
              <h2 ref={heading} tabIndex={-1}>{question.prompt}</h2>
              {question.mode === 'meaning' && <><div className="w-phonetic">{question.word.phonetic}</div><div className="w-pos">{question.word.pos}</div></>}
              <button className="btn btn-ghost mission-pronounce" aria-label={question.mode === 'listening' ? '听发音' : '播放单词发音'} onClick={pronounce}><Volume2 size={17} aria-hidden="true" />{question.mode === 'listening' ? '听发音' : '单词发音'}</button>
              {speechMessage && <p className="muted" role="status">{speechMessage}</p>}
            </div>
          </div>
          : <div className="word-display">
            <h2 ref={heading} tabIndex={-1}>{question.prompt}</h2>
            {question.mode === 'meaning' && <><div className="w-phonetic">{question.word.phonetic}</div><div className="w-pos">{question.word.pos}</div></>}
            <button className="btn btn-ghost mission-pronounce" aria-label={question.mode === 'listening' ? '听发音' : '播放单词发音'} onClick={pronounce}><Volume2 size={17} aria-hidden="true" />{question.mode === 'listening' ? '听发音' : '单词发音'}</button>
            {speechMessage && <p className="muted" role="status">{speechMessage}</p>}
          </div>}
        {question.mode === 'listening' && !answered && <button type="button" className="btn btn-ghost" onClick={revealWord}>听不到？改看单词</button>}
        {question.mode === 'spelling' ? <form className="spelling-form" onSubmit={event => { event.preventDefault(); submit(spelling) }}>
          <label htmlFor="vocab-spelling">输入对应的英文单词</label>
          <div className="spelling-slots" aria-hidden="true">
            {spellingChars.map((targetChar, charIdx) => {
              const typedChar = spelling[charIdx]
              const isSpace = targetChar === ' ' || targetChar === '-'
              const stateClass = isSpace
                ? 'is-sep'
                : typedChar === undefined
                  ? (charIdx === spelling.length ? 'is-caret' : '')
                  : typedChar.toLowerCase() === targetChar.toLowerCase()
                    ? 'is-match'
                    : 'is-mismatch'
              return <span key={charIdx} className={`spelling-slot ${stateClass}`}>{isSpace ? targetChar : (typedChar ?? '')}</span>
            })}
          </div>
          <input ref={spellingInput} id="vocab-spelling" value={spelling} onChange={event => handleSpellingChange(event.target.value)} disabled={answered || !!saveError} autoComplete="off" autoCapitalize="none" spellCheck={false} />
          <button className="btn btn-primary" disabled={answered || !!saveError || !spelling.trim()}>提交拼写</button>
        </form> : <div className="options" role="group" aria-label="答案选项">{question.options.map((option, i) => <button key={option.text} className={'option' + (answered && option.correct ? ' correct' : answered && picked === option.text ? ' wrong' : '')} disabled={answered || !!saveError} onClick={() => submit(option.text)}><kbd aria-hidden="true">{i + 1}</kbd><span>{option.text}</span>{answered && option.correct && <span role="img" aria-label="正确答案"><Check size={15} aria-hidden /></span>}{answered && !option.correct && picked === option.text && <span role="img" aria-label="本次答错"><X size={15} aria-hidden /></span>}</button>)}</div>}
        <AnswerHint key={index + ':' + question.word.id} question={question} disabled={answered} onUse={() => { hintUsed.current = true }} />
        {answered && <div className="mission-feedback" role="status"><strong>{isVocabAnswerCorrect(question, picked!) ? '回答正确' : '记住这条新线索'} · {question.word.word}</strong><p>{formatMeaning(question.word.meaning)}</p>{question.word.phrases?.map(({ phrase, translation }) => <p key={phrase}><span lang="en">{phrase}</span> · {translation}</p>)}{question.word.example && <p lang="en">{question.word.example}</p>}{question.word.exampleCn && <p className="muted">{question.word.exampleCn}</p>}{!question.word.example && <p className="muted">这个词暂未收录例句，可以先记住释义。</p>}{nextReview && <p className="muted">下次复习 · {new Date(nextReview).toLocaleString('zh-CN', { month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false })}</p>}</div>}
        {answered && wrongAnswer && <ErrorCard tag={wrongAnswer.tag} word={question.word.word} chosen={wrongAnswer.chosen} correctAnswer={question.mode === 'spelling' ? question.word.word : question.options.find(option => option.correct)?.text} />}
        <div className="mission-actions"><small>{question.mode === 'spelling' ? 'Enter 提交拼写' : `数字键 1${question.options.length > 1 ? `–${question.options.length}` : ''} 选择答案 · R 重播读音${!dueOnly ? ' · K 熟词跳过' : ''}`} · 答题后 Enter 继续</small>{answered && <button ref={continueButton} className="btn btn-primary" disabled={!persisted || !!saveError} onClick={advance}>{index + 1 >= target ? '查看战报' : '下一站'}{!persisted ? ' · 等待保存' : ' →'}</button>}</div>
      </section>
    </>}
  </div>
}
