import { useEffect, useMemo, useRef, useState } from 'react'
import { Check, Lightbulb, Swords, Trophy, ArrowRight, BookOpenText, Languages, Volume2, BookmarkPlus, X } from 'lucide-react'
import { elapsedSince } from '../../../engine/sessionTiming'
import { useProgress } from '../../../store/progressStore'
import { db } from '../../../store/db'
import { CHAPTERS } from '../../../data/reading'
import { WORDS } from '../../../data/words'
import { itemsForTrack } from '../../../data/curriculum'
import { useUI } from '../../../store/gameStore'
import type { Chapter, NarrativeChoice, Word } from '../../../types'
import GameHud from '../../game/GameHud'
import ErrorCard from '../../game/ErrorCard'
import { useChapterResult } from '../../game/ChapterShell'
import RoadmapNote from '../../game/RoadmapNote'
import ResponsiveSceneImage from '../../ui/ResponsiveSceneImage'
import { readingArtFor } from '../../../data/readingArt'
import { useOptionKeyboard } from '../../../hooks/useOptionKeyboard'
import { inferErrorTag, type ErrorTag } from '../../../engine/errorRouting'
import { displayOptions } from '../../../engine/optionOrder'
import { formatShortMeaning } from '../../../engine/meaning'
import { hasPronunciation, speakWord } from '../../../engine/vocabRound'

const GLOSSARY_FALLBACK: Record<string, { meaning: string; phonetic: string }> = {
  basement: { meaning: 'n. 地下室', phonetic: '/ˈbeɪsmənt/' },
  crooked: { meaning: 'adj. 歪斜的；弯曲的', phonetic: '/ˈkrʊkɪd/' },
  founding: { meaning: 'n. 创立；建校', phonetic: '/ˈfaʊndɪŋ/' },
  turbine: { meaning: 'n. 涡轮机', phonetic: '/ˈtɜːbaɪn/' },
  renewable: { meaning: 'adj. 可再生的', phonetic: '/rɪˈnjuːəbl/' },
  innovation: { meaning: 'n. 创新；革新', phonetic: '/ˌɪnəˈveɪʃn/' },
  polish: { meaning: 'v. 打磨；润色', phonetic: '/ˈpɒlɪʃ/' },
  vessel: { meaning: 'n. 船只；容器', phonetic: '/ˈvesl/' },
  beacon: { meaning: 'n. 灯标；信号灯', phonetic: '/ˈbiːkən/' },
  reef: { meaning: 'n. 礁石；暗礁', phonetic: '/riːf/' },
  logbook: { meaning: 'n. 航海日志；值班记录簿', phonetic: '/ˈlɒɡbʊk/' },
  composure: { meaning: 'n. 沉着；镇定', phonetic: '/kəmˈpəʊʒə(r)/' },
  distress: { meaning: 'n. 遇险；危难', phonetic: '/dɪˈstres/' }
}

type LookupState = {
  token: string
  wordId: string | null
  phonetic: string
  meaning: string
  collected: boolean
}

function tokenizePassage(text: string): string[] {
  return text.split(/([A-Za-z][A-Za-z'-]*)/g)
}

async function lookupWord(raw: string): Promise<LookupState> {
  const clean = raw.toLowerCase().replace(/^['-]+|['-]+$/g, '')
  const candidates = [clean]
  if (clean.endsWith('s') && clean.length > 3) candidates.push(clean.slice(0, -1))
  if (clean.endsWith('ed') && clean.length > 4) candidates.push(clean.slice(0, -2), clean.slice(0, -1))
  if (clean.endsWith('ing') && clean.length > 5) candidates.push(clean.slice(0, -3), clean.slice(0, -3) + 'e')
  let found: Word | undefined
  try {
    for (const candidate of candidates) {
      found = await db.wordBank.where('word').equals(candidate).first()
      if (found) break
    }
  } catch {
    // 离线库未加载时使用内置兜底词表
  }
  if (!found) {
    for (const candidate of candidates) {
      found = WORDS.find((entry) => entry.word.toLowerCase() === candidate)
      if (found) break
    }
  }
  if (found) {
    return {
      token: found.word,
      wordId: found.id,
      phonetic: found.phonetic,
      meaning: formatShortMeaning(found.meaning),
      collected: false
    }
  }
  const glossary = candidates.map((c) => GLOSSARY_FALLBACK[c]).find(Boolean)
  return {
    token: clean,
    wordId: null,
    phonetic: glossary?.phonetic ?? '',
    meaning: glossary?.meaning ?? '暂未收录到本地词库，可在设置中补齐离线词库后查词。',
    collected: false
  }
}

export default function ReadingGame() {
  const track = useUI((state) => state.track)
  const chapters = useMemo(() => itemsForTrack(track, 'reading', CHAPTERS), [track])
  const progress = useProgress((state) => state.progress)
  const userWords = useProgress((state) => state.userWords)
  const voiceRate = useProgress((state) => state.profile?.settings.voiceRate ?? 0.9)
  const answer = useProgress((state) => state.answer)
  const completeReading = useProgress((state) => state.completeReading)
  const collectWord = useProgress((state) => state.collectWord)
  const [chapter, setChapter] = useState<Chapter | null>(null)
  const [nodeId, setNodeId] = useState<string | null>(null)
  const [trail, setTrail] = useState<string[]>([])
  const [quizChoice, setQuizChoice] = useState<NarrativeChoice | null>(null)
  const [quizPicked, setQuizPicked] = useState<number | null>(null)
  const [quizAnswered, setQuizAnswered] = useState(false)
  const [finished, setFinished] = useState(false)
  const [showTranslation, setShowTranslation] = useState(false)
  const [lookup, setLookup] = useState<LookupState | null>(null)
  const [errorCard, setErrorCard] = useState<{ tag: ErrorTag; chosen?: string; correctAnswer?: string; explain?: string } | null>(null)
  const chapterResult = useChapterResult()
  const tally = useRef({ total: 0, correct: 0 })
  const startedAt = useRef(performance.now())
  const narrative = progress?.narrative ?? {}

  useEffect(() => { startedAt.current = performance.now(); setLookup(null) }, [chapter?.id, nodeId, quizChoice?.next])
  useEffect(() => {
    setChapter(null)
    setNodeId(null)
    setTrail([])
    setQuizChoice(null)
    setQuizPicked(null)
    setQuizAnswered(false)
    setFinished(false)
    setShowTranslation(false)
    setLookup(null)
    setErrorCard(null)
    tally.current = { total: 0, correct: 0 }
    startedAt.current = performance.now()
  }, [track])

  const reviewTarget = useUI((state) => state.reviewTarget)
  const consumeReviewTarget = useUI((state) => state.consumeReviewTarget)
  useEffect(() => {
    if (!reviewTarget || reviewTarget.module !== 'reading') return
    const [chapterId, targetNodeId] = reviewTarget.contentId.split(':')
    const target = chapters.find((candidate) => candidate.id === chapterId)
    consumeReviewTarget()
    if (!target) return
    const nodeKey = targetNodeId && target.nodes[targetNodeId] ? targetNodeId : target.start
    const choice = target.nodes[nodeKey]?.choices.find((candidate) => candidate.quiz)
    if (!choice) return
    setChapter(target)
    setNodeId(nodeKey)
    setTrail([nodeKey])
    setQuizChoice(choice)
    setQuizPicked(null)
    setQuizAnswered(false)
    setErrorCard(null)
    setFinished(false)
    startedAt.current = performance.now()
  }, [reviewTarget, chapters, consumeReviewTarget])

  function startChapter(nextChapter: Chapter) {
    setChapter(nextChapter)
    setNodeId(nextChapter.start)
    setTrail([nextChapter.start])
    setQuizChoice(null)
    setQuizPicked(null)
    setQuizAnswered(false)
    setErrorCard(null)
    setFinished(false)
    setLookup(null)
  }

  function goTo(next: string) {
    if (!chapter) return
    setTrail((current) => [...current, next])
    setLookup(null)
    setErrorCard(null)
    if (next.startsWith('end')) {
      void completeReading(chapter.id)
      setFinished(true)
      chapterResult.report(tally.current.total, tally.current.correct)
    } else setNodeId(next)
  }

  function choose(choice: NarrativeChoice) {
    if (choice.quiz) {
      setQuizChoice(choice)
      setQuizPicked(null)
      setQuizAnswered(false)
      setErrorCard(null)
    } else goTo(choice.next)
  }

  const quizView = useMemo(
    () => (quizChoice?.quiz ? displayOptions(quizChoice.quiz.options, quizChoice.quiz.answer, `${chapter?.id ?? 'chapter'}:${nodeId ?? ''}:${quizChoice.next}`) : []),
    [quizChoice, chapter?.id, nodeId]
  )

  function continueAfterQuiz() {
    if (!quizChoice) return
    const nextTarget = quizChoice.next
    setQuizChoice(null)
    setQuizPicked(null)
    setQuizAnswered(false)
    setErrorCard(null)
    goTo(nextTarget)
  }

  function retryQuiz() {
    setQuizPicked(null)
    setQuizAnswered(false)
    setErrorCard(null)
  }

  function answerQuiz(displayIndex: number) {
    if (!quizChoice?.quiz || quizAnswered || !chapter) return
    const quiz = quizChoice.quiz
    const option = quizView[displayIndex]
    if (!option) return
    const index = option.sourceIndex
    const correct = index === quiz.answer
    const tag = inferErrorTag({ module: 'reading', prompt: quiz.prompt, options: quiz.options, chosen: quiz.options[index], correctAnswer: quiz.options[quiz.answer], explain: quiz.explain })
    setQuizPicked(index)
    setQuizAnswered(true)
    setErrorCard(correct ? null : { tag, chosen: quiz.options[index], correctAnswer: quiz.options[quiz.answer], explain: quiz.explain })
    void answer({
      module: 'reading',
      correct,
      timeMs: elapsedSince(startedAt.current, performance.now()),
      mistake: {
        module: 'reading',
        contentId: `${chapter.id}:${nodeId ?? chapter.start}`,
        prompt: quiz.prompt,
        chosen: quiz.options[index],
        correctAnswer: quiz.options[quiz.answer],
        tag,
        explain: quiz.explain
      }
    })
    tally.current = { total: tally.current.total + 1, correct: tally.current.correct + (correct ? 1 : 0) }
  }

  async function inspectWord(token: string) {
    const result = await lookupWord(token)
    const alreadySaved = !!result.wordId && userWords.some((entry) => entry.wordId === result.wordId)
    setLookup({ ...result, collected: alreadySaved })
  }

  async function addLookupToQueue() {
    if (!lookup?.wordId) return
    await collectWord(lookup.wordId)
    setLookup((current) => current ? { ...current, collected: true } : null)
  }

  const quizCorrect = quizChoice?.quiz?.answer
  useOptionKeyboard({
    enabled: !!quizChoice?.quiz,
    count: quizView.length,
    onPick: answerQuiz,
    onConfirm: quizAnswered
      ? (quizPicked === quizCorrect ? continueAfterQuiz : retryQuiz)
      : undefined
  })

  if (!chapter) return <div className="quiz-panel"><GameHud module="reading" /><div className="card"><div className="card-title"><BookOpenText size={16} aria-hidden /> 故事图书馆 · 章节地图</div><p className="muted">阅读分级英文故事，点击正文单词可即时查词并加入复习队列。</p>{chapters.length === 0 ? <p className="muted mt14">当前路线暂无阅读章节，请切换学习路线后重试。</p> : <div className="chapter-map mt14">{chapters.map((candidate, index) => { const done = !!narrative[candidate.id]; const art = readingArtFor(candidate.id); return <button key={candidate.id} className={`chapter-stop ${done ? 'done' : ''}`} onClick={() => startChapter(candidate)}><span className="chapter-stop-art">{art ? <ResponsiveSceneImage assetStem={art.stem} sizes="(max-width: 640px) 100vw, 220px" alt={art.alt} /> : null}<b className="chapter-stop-badge">{done ? <Check size={14} aria-hidden /> : index + 1}</b></span><strong>{candidate.title}</strong><small>{done ? '已通关 · 可重玩' : candidate.intro.slice(0, 42) + '…'}</small></button> })}</div>}<RoadmapNote module="reading" /></div></div>

  if (finished) return <div className="quiz-panel"><div className="card center"><Trophy size={44} aria-hidden /><h2>本章完成！</h2><div className="reading-trail compact">{trail.map((step, index) => <span key={`${step}-${index}`}>{index + 1}</span>)}</div><div className="guide-actions mt14"><button className="btn btn-primary" onClick={() => setChapter(null)}>返回章节地图</button><button className="btn btn-ghost" onClick={() => startChapter(chapter)}>重新探索</button></div></div></div>

  const node = chapter.nodes[nodeId ?? chapter.start] ?? chapter.nodes[chapter.start]
  if (!node) return <div className="quiz-panel"><div className="card center"><h2>本章内容暂不可用</h2><button className="btn btn-ghost mt14" onClick={() => setChapter(null)}>返回章节地图</button></div></div>

  const tokens = tokenizePassage(node.text)

  return <div className="quiz-panel"><GameHud module="reading" /><div className="card">
    <div className="card-title"><BookOpenText size={16} aria-hidden /> {chapter.title}<button className="btn btn-ghost" style={{ marginLeft: 'auto' }} onClick={() => setChapter(null)}>退出</button></div>
    {readingArtFor(chapter.id) && <figure className="story-hero"><ResponsiveSceneImage assetStem={readingArtFor(chapter.id)!.stem} sizes="(max-width: 640px) 100vw, 800px" alt={readingArtFor(chapter.id)!.alt} /><figcaption>{chapter.intro}</figcaption></figure>}
    <div className="reading-map-bar">
      <span>进度轨迹</span>
      <div className="reading-trail">{trail.map((step, index) => <span key={`${step}-${index}`} className={step === nodeId ? 'current' : ''}>{index + 1}</span>)}</div>
      <div className="reading-tools">
        {hasPronunciation() && <button type="button" className="btn btn-ghost" onClick={() => speakWord(node.text, voiceRate)}><Volume2 size={14} aria-hidden /> 朗读本段</button>}
        {node.textCn && <button type="button" className="btn btn-ghost" aria-pressed={showTranslation} onClick={() => setShowTranslation((v) => !v)}><Languages size={14} aria-hidden /> {showTranslation ? '隐藏译文' : '对照译文'}</button>}
      </div>
    </div>
    <div className="story-box" lang="en">
      <p className="story-passage">
        {tokens.map((part, idx) => /^[A-Za-z][A-Za-z'-]*$/.test(part)
          ? <button key={idx} type="button" className="story-word" onClick={() => void inspectWord(part)}>{part}</button>
          : <span key={idx}>{part}</span>
        )}
      </p>
      {showTranslation && node.textCn && <p className="story-translation muted" lang="zh-CN">{node.textCn}</p>}
    </div>
    {lookup && (
      <div className="word-lookup-card" role="status">
        <div className="word-lookup-head">
          <div>
            <strong lang="en">{lookup.token}</strong>
            {lookup.phonetic && <span className="muted"> {lookup.phonetic}</span>}
          </div>
          <div className="word-lookup-actions">
            {hasPronunciation() && <button type="button" className="btn btn-ghost" aria-label={`朗读 ${lookup.token}`} onClick={() => speakWord(lookup.token, voiceRate)}><Volume2 size={14} aria-hidden /></button>}
            {lookup.wordId && (
              <button type="button" className="btn btn-primary" disabled={lookup.collected} onClick={() => void addLookupToQueue()}>
                <BookmarkPlus size={14} aria-hidden /> {lookup.collected ? '已在复习队列' : '加入生词本'}
              </button>
            )}
            <button type="button" className="btn btn-ghost" aria-label="关闭查词卡" onClick={() => setLookup(null)}><X size={14} aria-hidden /></button>
          </div>
        </div>
        <p>{lookup.meaning}</p>
      </div>
    )}
    {!quizChoice && <div className="mt14">{node.choices.map((choice, index) => <button key={index} className="story-choice" onClick={() => choose(choice)}>{choice.quiz ? <Swords size={14} aria-hidden /> : <ArrowRight size={14} aria-hidden />} {choice.label}</button>)}</div>}
    {quizChoice?.quiz && <div className="mt14">
      <div className="explain-box"><b><Swords size={13} aria-hidden /> 考点题：</b>{quizChoice.quiz.prompt}</div>
      <div className="options mt8">{quizView.map((option, index) => {
        let className = 'option'
        if (quizAnswered) {
          if (option.correct) className += ' correct'
          else if (quizPicked === option.sourceIndex) className += ' wrong'
        }
        return <button key={option.text} className={className} disabled={quizAnswered} onClick={() => answerQuiz(index)}><kbd aria-hidden="true">{index + 1}</kbd><span>{option.text}</span>{quizAnswered && option.correct && <span role="img" aria-label="正确答案"><Check size={15} aria-hidden /></span>}{quizAnswered && !option.correct && quizPicked === option.sourceIndex && <span role="img" aria-label="本次答错"><X size={15} aria-hidden /></span>}</button>
      })}</div>
      {!quizAnswered && <p className="interaction-hint muted mt8">数字键 1–{quizView.length} 选择答案</p>}
      {quizAnswered && quizPicked === quizChoice.quiz.answer && (
        <div className="explain-box mt8">
          <Lightbulb size={14} aria-hidden /> {quizChoice.quiz.explain}
          <div className="mt8"><button className="btn btn-primary" onClick={continueAfterQuiz}>继续故事 <ArrowRight size={14} aria-hidden /></button></div>
        </div>
      )}
      {quizAnswered && quizPicked !== quizChoice.quiz.answer && (
        <div className="mt8">
          {errorCard && <ErrorCard tag={errorCard.tag} chosen={errorCard.chosen} correctAnswer={errorCard.correctAnswer} explain={errorCard.explain} onDismiss={() => setErrorCard(null)} />}
          <div className="mt8"><button className="btn btn-ghost" onClick={retryQuiz}>重新作答</button></div>
        </div>
      )}
      {quizAnswered && <p className="interaction-hint muted mt8">{quizPicked === quizChoice.quiz.answer ? 'Enter 继续故事' : 'Enter 重新作答'}</p>}
    </div>}
  </div></div>
}
