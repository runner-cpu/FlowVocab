import { useEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react'
import { Check } from 'lucide-react'
import { useProgress } from '../../../store/progressStore'
import { LISTENING_ITEMS } from '../../../data/listening'
import { itemsForTrack } from '../../../data/curriculum'
import { DIALOGUE_SCENES, type DialogueScene } from '../../../data/dialogue'
import type { DialogueMatchResult } from '../../../engine/dialogue'
import { useUI } from '../../../store/gameStore'
import type { LearningTrack, ListeningItem } from '../../../types'
import DialogueMode from './DialogueMode'
import { useChapterResult } from '../../game/ChapterShell'
import GameHud from '../../game/GameHud'
import ErrorCard from '../../game/ErrorCard'
import { elapsedSince } from '../../../engine/sessionTiming'
import { displayOptions } from '../../../engine/optionOrder'
import { inferErrorTag, type ErrorTag } from '../../../engine/errorRouting'

interface Recognition {
  lang: string
  interimResults: boolean
  continuous: boolean
  onresult: ((event: { results: { [index: number]: { 0: { transcript: string } } } }) => void) | null
  onend: (() => void) | null
  onerror: ((event: { error?: string }) => void) | null
  start: () => void
  stop: () => void
  abort?: () => void
}
const clean = (text: string) => text.toLowerCase().replace(/[^a-z0-9']/g, '')
function alignWords(target: string[], spoken: string[]): boolean[] {
  let cursor = 0
  return target.map((word) => {
    const index = spoken.findIndex((candidate, i) => i >= cursor && candidate === clean(word))
    if (index < 0) return false
    cursor = index + 1
    return true
  })
}

/** 听力模块的两种练习模式：默认仍是听写，语音陪练为增量能力。 */
const LISTENING_MODES = [
  { id: 'dictation', label: '听写练习' },
  { id: 'dialogue', label: '语音陪练' }
] as const
type ListeningMode = (typeof LISTENING_MODES)[number]['id']

/**
 * 学习路线 → 与其听力侧重最贴近的离线对话场景。
 * 听力模块在四条路线上的学习场景都是「星际电台」（听力码头），
 * 因此默认场景统一指向 radio-station；没有映射时回退到第一个场景。
 */
const TRACK_DIALOGUE_SCENE: Partial<Record<LearningTrack, string>> = {
  primary: 'radio-station',
  'middle-high': 'radio-station',
  advanced: 'radio-station',
  cet: 'radio-station'
}
function defaultDialogueSceneId(track: LearningTrack): string {
  const mapped = DIALOGUE_SCENES.find((candidate) => candidate.id === TRACK_DIALOGUE_SCENE[track])
  return (mapped ?? DIALOGUE_SCENES[0]).id
}

export default function ListeningGame({ items = LISTENING_ITEMS }: { items?: ListeningItem[] }) {
  const track = useUI(state => state.track)
  const selectedItems = items === LISTENING_ITEMS ? itemsForTrack(track, 'listening', items) : items
  const answer = useProgress(state => state.answer)
  const passListening = useProgress(state => state.passListening)
  const saveError = useProgress(state => state.saveError)
  const voiceRate = useProgress(state => state.profile?.settings.voiceRate ?? .9)
  const [qIndex, setQIndex] = useState(0)
  const [speaking, setSpeaking] = useState(false)
  const [listening, setListening] = useState(false)
  const [recognized, setRecognized] = useState('')
  const [result, setResult] = useState<{ hits: boolean[]; ratio: number } | null>(null)
  const [done, setDone] = useState(false)
  const [picked, setPicked] = useState<Record<number, number>>({})
  const [answered, setAnswered] = useState(false)
  const [speechError, setSpeechError] = useState('')
  const [selectionMode, setSelectionMode] = useState(false)
  const [mode, setMode] = useState<ListeningMode>('dictation')
  const [dialogueSceneId, setDialogueSceneId] = useState(() => defaultDialogueSceneId(track))
  const [passedDialogueIds, setPassedDialogueIds] = useState<Set<string>>(() => new Set())
  // 听力是六个模块里唯一没接错因卡的：答错只显示「本题有错误」。
  // 它的错误几乎都来自漏听细节，用同一离线规则给出卡片并与其它模块保持一致。
  const [errorCard, setErrorCard] = useState<{ tag: ErrorTag; chosen?: string; correctAnswer?: string; explain?: string } | null>(null)
  const chapterResult = useChapterResult()
  /** 本次进入模块的累计成绩，够章节门槛才结算。 */
  const tally = useRef({ total: 0, correct: 0 })
  const tabRefs = useRef<Partial<Record<ListeningMode, HTMLButtonElement | null>>>({})
  const t0 = useRef(performance.now())
  const submitted = useRef(false)
  const generation = useRef(0)
  const recRef = useRef<Recognition | null>(null)
  const advanceTimer = useRef<number | null>(null)
  const speechWindow = window as unknown as { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition }
  const RecognitionCtor = speechWindow.SpeechRecognition || speechWindow.webkitSpeechRecognition
  const recSupport = !!RecognitionCtor && !selectionMode
  const ttsSupport = 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined'
  const item = selectedItems[qIndex]
  const contentKey = selectedItems.map(candidate => candidate.id).join('|')
  const targetWords = item?.text.split(/\s+/) ?? []

  function stopMedia() {
    generation.current += 1
    const recognition = recRef.current
    recRef.current = null
    if (recognition) {
      recognition.onresult = recognition.onend = recognition.onerror = null
      try { if (recognition.abort) recognition.abort(); else recognition.stop() } catch { /* Recognition may already be stopped. */ }
    }
    if (ttsSupport) window.speechSynthesis.cancel()
    if (advanceTimer.current !== null) window.clearTimeout(advanceTimer.current)
    advanceTimer.current = null
  }
  function resetQuestion() {
    stopMedia()
    t0.current = performance.now()
    submitted.current = false
    setPicked({})
    setAnswered(false)
    setResult(null)
    setRecognized('')
    setListening(false)
    setSpeaking(false)
    setErrorCard(null)
  }
  useEffect(() => {
    resetQuestion()
    setQIndex(0)
    setDone(false)
    setDialogueSceneId(defaultDialogueSceneId(track))
    setPassedDialogueIds(new Set())
    tally.current = { total: 0, correct: 0 }
    return stopMedia
    // The route content owns the practice lifecycle.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [track, contentKey])
  useEffect(() => { resetQuestion() }, [qIndex])

  // 从错题回顾回到听力时，切回听写标签并直接定位到那道句子。
  const reviewTarget = useUI((state) => state.reviewTarget)
  const consumeReviewTarget = useUI((state) => state.consumeReviewTarget)
  useEffect(() => {
    if (!reviewTarget || reviewTarget.module !== 'listening') return
    const index = selectedItems.findIndex((candidate) => candidate.id === reviewTarget.contentId)
    consumeReviewTarget()
    if (index < 0) return
    setMode('dictation')
    setQIndex(index)
    setDone(false)
    resetQuestion()
    // resetQuestion 只读 ref 与 setter，不需要进入依赖列表。
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reviewTarget, selectedItems, consumeReviewTarget])

  function speak() {
    if (!item || !ttsSupport) return
    try {
      const token = generation.current
      const utterance = new SpeechSynthesisUtterance(item.text)
      utterance.lang = 'en-US'
      utterance.rate = voiceRate
      utterance.onend = () => { if (generation.current === token) setSpeaking(false) }
      utterance.onerror = () => { if (generation.current === token) { setSpeaking(false); setSpeechError('朗读暂不可用，可以对照原句练习。') } }
      window.speechSynthesis.cancel()
      setSpeaking(true)
      window.speechSynthesis.speak(utterance)
    } catch { setSpeaking(false); setSpeechError('朗读暂不可用，可以对照原句练习。') }
  }
  function finish(transcript: string) {
    if (!item || submitted.current) return
    submitted.current = true
    const hits = alignWords(targetWords, transcript.split(/\s+/).map(clean).filter(Boolean))
    const ratio = hits.filter(Boolean).length / Math.max(hits.length, 1)
    const correct = ratio >= .6
    setRecognized(transcript)
    setResult({ hits, ratio })
    if (!correct) setErrorCard({ tag: 'listening-detail', chosen: transcript || undefined, correctAnswer: item.text, explain: '跟读匹配按识别文字逐词比对；漏听或吞音会让关键词缺失，先慢速重听一遍再跟读。' })
    void answer({
      module: 'listening',
      correct,
      timeMs: elapsedSince(t0.current, performance.now()),
      mistake: {
        module: 'listening',
        contentId: item.id,
        prompt: item.text,
        chosen: transcript || undefined,
        correctAnswer: item.text,
        // 听写的错基本都是漏听/听错细节，统一走 listening-detail 标签订口。
        tag: 'listening-detail',
        explain: '跟读匹配只看识别文字与参考句的重合度，慢速重听一遍再跟读通常能补齐漏听的词。'
      }
    })
    tally.current = { total: tally.current.total + 1, correct: tally.current.correct + (correct ? 1 : 0) }
    if (correct) void passListening(item.id)
  }
  function startListen() {
    if (!RecognitionCtor || !item || submitted.current || listening || saveError) return
    stopMedia()
    const token = generation.current
    const current = () => token === generation.current
    const fail = () => {
      if (!current()) return
      stopMedia()
      setListening(false)
      setSelectionMode(true)
      setSpeechError('麦克风或语音识别暂不可用，已切换到选词练习。')
    }
    try {
      const recognition = new RecognitionCtor()
      recognition.lang = 'en-US'
      recognition.interimResults = false
      recognition.continuous = false
      recognition.onresult = event => { if (current()) finish(event.results[0]?.[0]?.transcript ?? '') }
      recognition.onend = () => { if (current()) { setListening(false); recRef.current = null } }
      recognition.onerror = fail
      recRef.current = recognition
      setListening(true)
      setSpeechError('')
      t0.current = performance.now()
      recognition.start()
    } catch { fail() }
  }
  function next() {
    if (saveError) return
    resetQuestion()
    // 完成一侧练习（跟读或选词）时把本轮累计成绩交给章节壳。
    chapterResult.report(tally.current.total, tally.current.correct)
    if (qIndex + 1 >= selectedItems.length) setDone(true)
    else setQIndex(qIndex + 1)
  }
  function pick(blankIndex: number, displayIndex: number) {
    if (!item || answered || submitted.current || saveError || picked[blankIndex] !== undefined) return
    const blank = item.blanks.find(candidate => candidate.index === blankIndex)
    if (!blank) return
    // 展示顺序被打乱过，这里把展示位映射回选项原文下标，判定与记录都仍用原下标。
    const optionIndex = blankViews.find(view => view.blankIndex === blankIndex)?.options[displayIndex]?.sourceIndex
    if (optionIndex === undefined) return
    const choices = { ...picked, [blankIndex]: optionIndex }
    setPicked(choices)
    if (!item.blanks.every(candidate => choices[candidate.index] !== undefined)) return
    const correct = item.blanks.every(candidate => candidate.options[choices[candidate.index]] === candidate.answer)
    submitted.current = true
    setAnswered(true)
    const chosenText = item.blanks.map(candidate => candidate.options[choices[candidate.index]]).join(' / ')
    const correctText = item.blanks.map(candidate => candidate.answer).join(' / ')
    void answer({
      module: 'listening',
      correct,
      timeMs: elapsedSince(t0.current, performance.now()),
      mistake: {
        module: 'listening',
        contentId: item.id,
        prompt: item.text,
        chosen: chosenText,
        correctAnswer: correctText,
        tag: 'listening-detail',
        explain: '选词题的答案就藏在原句里，先慢速听一遍抓关键词，再逐词核对。'
      }
    })
    tally.current = { total: tally.current.total + 1, correct: tally.current.correct + (correct ? 1 : 0) }
    setErrorCard(correct ? null : {
      tag: inferErrorTag({ module: 'listening', prompt: item.text, options: item.blanks.flatMap(blank => blank.options), chosen: chosenText, correctAnswer: correctText }),
      chosen: chosenText,
      correctAnswer: correctText,
      explain: '选词题的答案就藏在原句里，先慢速听一遍抓关键词，再逐词核对。'
    })
    if (correct) {
      void passListening(item.id)
      advanceTimer.current = window.setTimeout(() => {
        if (!useProgress.getState().saveError) next()
      }, 1100)    }
  }
  const allCorrect = !!item && item.blanks.every(blank => blank.options[picked[blank.index]] === blank.answer)
  // 每个挖空单独按「句子 id + 挖空序号」重排，正确词不再固定在第一个按钮。
  const blankViews = useMemo(
    () => (item?.blanks ?? []).map(blank => ({
      blankIndex: blank.index,
      options: displayOptions(blank.options, blank.options.indexOf(blank.answer), `${item?.id ?? 'item'}:${blank.index}`)
    })),
    [item]
  )

  function selectMode(next: ListeningMode) {
    if (next !== mode) chapterResult.report(tally.current.total, tally.current.correct)
    setMode(next)
    // 切换标签时停掉听写侧的朗读与识别；DialogueMode 卸载时清理自己的麦克风会话。
    stopMedia()
  }
  function onTabKeyDown(event: ReactKeyboardEvent<HTMLButtonElement>) {
    const current = LISTENING_MODES.findIndex(candidate => candidate.id === mode)
    let next = -1
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') next = (current + 1) % LISTENING_MODES.length
    else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') next = (current - 1 + LISTENING_MODES.length) % LISTENING_MODES.length
    else if (event.key === 'Home') next = 0
    else if (event.key === 'End') next = LISTENING_MODES.length - 1
    if (next < 0) return
    event.preventDefault()
    const target = LISTENING_MODES[next]
    selectMode(target.id)
    tabRefs.current[target.id]?.focus()
  }
  function openScene(questionId: string, result: DialogueMatchResult, timeMs: number, transcript: string) {
    const question = DIALOGUE_SCENES.flatMap(scene => scene.questions).find(candidate => candidate.id === questionId)
    const correct = result.stars >= 2
    // 语音陪练与听写共用进度写入：XP、错题本、每日统计和恢复后的状态不再只存在内存。
    void answer({
      module: 'listening',
      correct,
      timeMs: Math.max(1, timeMs),
      mistake: {
        module: 'listening',
        contentId: questionId,
        prompt: question?.prompt ?? questionId,
        chosen: transcript,
        correctAnswer: question?.spoken,
        tag: 'listening-detail',
        explain: result.feedbackZh.join(' ')
      }
    })
    if (result.stars > 0) setPassedDialogueIds(current => (current.has(questionId) ? current : new Set(current).add(questionId)))
    // 语音陪练同样计入听力章节：每题一次作答，够门槛后由章节壳统一结算。
    tally.current = { total: tally.current.total + 1, correct: tally.current.correct + (correct ? 1 : 0) }
    chapterResult.report(tally.current.total, tally.current.correct)
  }
  const dialogueScene: DialogueScene = DIALOGUE_SCENES.find(candidate => candidate.id === dialogueSceneId) ?? DIALOGUE_SCENES[0]
  const tablist = <div className="task-tabs" role="tablist" aria-label="听力练习模式">
    {LISTENING_MODES.map(candidate => <button
      key={candidate.id}
      type="button"
      role="tab"
      id={`listening-tab-${candidate.id}`}
      aria-selected={mode === candidate.id}
      aria-controls={`listening-panel-${candidate.id}`}
      tabIndex={mode === candidate.id ? 0 : -1}
      className={`btn ${mode === candidate.id ? 'btn-primary' : 'btn-ghost'}`}
      ref={node => { tabRefs.current[candidate.id] = node }}
      onClick={() => selectMode(candidate.id)}
      onKeyDown={onTabKeyDown}
    >{candidate.label}</button>)}
  </div>
  if (mode === 'dialogue') return <div className="quiz-panel">
    {tablist}
    <div id="listening-panel-dialogue" role="tabpanel" aria-labelledby="listening-tab-dialogue">
      {saveError && <p role="alert" className="explain-box">{saveError}</p>}
      <div className="dialogue-scene-field">
        <label className="muted" htmlFor="dialogue-scene-select">选择场景</label>
        <select id="dialogue-scene-select" className="dialogue-input mt8" value={dialogueScene.id} onChange={event => setDialogueSceneId(event.target.value)}>
          {DIALOGUE_SCENES.map(candidate => <option key={candidate.id} value={candidate.id}>{candidate.title} · {candidate.place}</option>)}
        </select>
      </div>
      <DialogueMode scene={dialogueScene} passedIds={passedDialogueIds} onScored={openScene} />
    </div>
  </div>
  const dictationDone = <div className="card center"><h2>星际电台本轮完成</h2><p className="muted mt8">完成 {selectedItems.length} 句练习。跟读匹配只是练习参考，不是发音能力评分。</p><button className="btn btn-primary mt14" onClick={() => { resetQuestion(); setQIndex(0); setDone(false) }}>再来一轮</button></div>
  const dictationEmpty = <div className="card" role="status"><h2>当前路线暂无听力内容</h2><p>请选择其他学习路线。</p></div>
  return <div className="quiz-panel">{tablist}
    <div id="listening-panel-dictation" role="tabpanel" aria-labelledby="listening-tab-dictation">
      {done ? dictationDone : !item ? dictationEmpty : <>
        <GameHud module="listening" /><div className="card audio-panel">
    {speechError && <p role="alert" className="explain-box">{speechError}</p>}
    <div className="hero-actions">
      <button className="btn btn-primary" onClick={speak} disabled={speaking || !ttsSupport}>{speaking ? '正在播放…' : '播放原句'}</button>
      {recSupport && <button className="btn btn-ghost" onClick={startListen} disabled={listening || !!result || !!saveError}>{listening ? '正在听…' : '开始跟读'}</button>}
      {recSupport && <button className="btn btn-ghost" onClick={() => { resetQuestion(); setSelectionMode(true) }}>切换选词练习</button>}
    </div>
    {recSupport ? <>
      <p className="muted mt8">语音识别可能由浏览器的在线服务处理音频；不想使用麦克风可选择选词练习。</p>
      {!ttsSupport && <p className="muted mt8">浏览器不支持朗读。原句：{item.text}</p>}
      <div className="sentence-blanks" lang="en">{result ? targetWords.map((word, i) => <span key={i} className={`lm-word ${result.hits[i] ? 'lm-hit' : 'lm-miss'}`} aria-label={`${word}，${result.hits[i] ? '已匹配' : '未匹配'}`}>{word}</span>) : listening ? '请读出你听到的句子' : '播放原句后开始跟读'}</div>
      {result && <div className="score-report" role="status"><strong>命中 {Math.round(result.ratio * 100)}% {result.ratio >= .6 ? <><Check size={14} aria-hidden /> 点亮本句</> : '未达标，可重试'}</strong><p>识别结果：{recognized || '未识别到内容'}</p><p lang="en">原句：{item.text}</p><p className="muted">按识别文字匹配，结果不代表发音评分。</p><button className="btn btn-ghost mt8" onClick={resetQuestion} disabled={!!saveError}>再试一次</button><button className="btn btn-primary mt8" onClick={next} disabled={!!saveError}>{qIndex + 1 >= selectedItems.length ? '完成本轮' : '下一句'}</button></div>}
      {errorCard && <ErrorCard tag={errorCard.tag} chosen={errorCard.chosen} correctAnswer={errorCard.correctAnswer} explain={errorCard.explain} onDismiss={() => setErrorCard(null)} />}
    </> : <>
      <p className="muted mt8">选出原句中的单词。{!ttsSupport && '当前浏览器不支持朗读：先根据上下文作答，提交后会显示原句供核对。'}</p>
      {!ttsSupport && !answered && <p className="explain-box" role="note">此环境无法播放语音，原句将在作答后显示，避免直接照抄答案。</p>}
      {!ttsSupport && answered && <details className="explain-box" open><summary>查看原句</summary><p lang="en">{item.text}</p></details>}
      <div className="sentence-blanks" lang="en">{targetWords.map((word, index) => { const blank = item.blanks.find(candidate => candidate.index === index); return <span key={index}>{blank ? picked[index] !== undefined ? blank.options[picked[index]] : '_____' : word} </span> })}</div>
      {blankViews.map(view => <div key={view.blankIndex} className="word-options" role="group" aria-label={`第 ${view.blankIndex + 1} 个词`}>
        {view.options.map((option, index) => <button key={option.text} className={`btn ${picked[view.blankIndex] !== undefined && option.correct ? 'btn-success' : 'btn-ghost'}`} disabled={picked[view.blankIndex] !== undefined || !!saveError} onClick={() => pick(view.blankIndex, index)}>{option.text}</button>)}
      </div>)}
      {answered && <div className="score-report" role="status"><strong>{allCorrect ? '回答正确' : '本题有错误，请继续练习。'}</strong>{!allCorrect && <button className="btn btn-primary mt8" onClick={resetQuestion} disabled={!!saveError}>再试一次</button>}<button className="btn btn-ghost mt8" onClick={next} disabled={!!saveError}>{allCorrect ? '下一句' : '跳过本题'}</button></div>}
      {errorCard && <ErrorCard tag={errorCard.tag} chosen={errorCard.chosen} correctAnswer={errorCard.correctAnswer} explain={errorCard.explain} onDismiss={() => setErrorCard(null)} />}
    </>}
    <p className="muted mt14">第 {qIndex + 1} / {selectedItems.length} 句</p>
  </div></>}
    </div>
  </div>
}
