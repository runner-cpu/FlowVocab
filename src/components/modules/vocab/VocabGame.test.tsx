import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { db } from '../../../store/db'
import { useProgress } from '../../../store/progressStore'
import type { Word } from '../../../types'
import VocabGame from './VocabGame'
import { useUI } from '../../../store/gameStore'

const words: Word[] = ['explore', 'discover', 'sail', 'return'].map((word, i) => ({ id: word, word, meaning: ['探索', '发现', '航行', '返回'][i], phonetic: '', example: `${word} the island`, exampleCn: '岛屿之旅', level: 0, pos: 'v.', phrases: [{ phrase: `${word} together`, translation: '一起行动' }] }))
beforeEach(async () => {
  useUI.setState({ track: 'middle-high', reviewWordId: null, reviewWordLevel: null })
  await db.delete()
  await db.open()
  await useProgress.getState().init()
  const profile = { ...useProgress.getState().profile!, settings: { zenMode: true, volume: 0, voiceRate: 1 } }
  await db.userProfile.put(profile)
  useProgress.setState({ profile })
  await useProgress.getState().startSession('vocab')
})
afterEach(async () => { cleanup(); await db.delete() })

describe('real vocabulary mission', () => {
  const pictureWords = ['cherry', 'owl', 'ruler', 'goose', 'extra'].map((word, i) => ({
    ...words[0], word, id: `picture-${i}`, meaning: `raw meaning ${i}`, example: 'unrelated example', source: 'ecdict' as const,
  }))
  it('uses the picture sense for both targets and distractors and preserves the original study ID', async () => {
    useUI.setState({ track: 'primary' })
    render(<VocabGame words={pictureWords} roundSize={5} mode="meaning" random={() => .999} />)
    const choices = await screen.findByRole('group', { name: '答案选项' })
    expect(screen.getByRole('heading', { name: 'cherry' })).toBeVisible()
    expect(choices).not.toHaveTextContent('raw meaning')
    for (const name of ['樱桃', '猫头鹰', '直尺', '鹅']) expect(within(choices).getByRole('button', { name })).toBeVisible()
    fireEvent.click(within(choices).getByRole('button', { name: '樱桃' }))
    expect(await screen.findByText('A red cherry sits on the cake.')).toBeVisible()
    expect(screen.getByText('蛋糕上有一颗红樱桃。')).toBeVisible()
    expect(screen.getByText('a red cherry')).toBeVisible()
    expect(screen.queryByText('unrelated example')).toBeNull()
    await waitFor(() => expect(screen.getByRole('button', { name: /下一站/ })).toBeEnabled())
    expect((await db.userWords.toArray())[0]).toMatchObject({ wordId: 'picture-0', correct: 1 })
    expect(pictureWords[0].meaning).toBe('raw meaning 0')
  })

  it('explains how to restore the primary picture pool instead of teaching an unrelated word', async () => {
    useUI.setState({ track: 'primary' })
    render(<VocabGame words={words} mode="meaning" />)
    expect(await screen.findByRole('alert')).toHaveTextContent(/小学图卡.*第 1 档/)
    expect(screen.queryByRole('group', { name: '答案选项' })).toBeNull()
    expect(screen.getByRole('button', { name: '重试加载词库' })).toBeEnabled()
  })

  it('uses real lesson meanings for missing distractors without adding new targets to a sparse pool', async () => {
    useUI.setState({ track: 'primary' })
    render(<VocabGame words={pictureWords.slice(0, 1)} mode="meaning" />)
    const choices = await screen.findByRole('group', { name: '答案选项' })
    expect(within(choices).getAllByRole('button')).toHaveLength(4)
    expect(within(choices).getByRole('button', { name: '樱桃' })).toBeVisible()
    expect(choices).not.toHaveTextContent('raw meaning')
  })

  it('does not reveal the spelling through the picture alt text or hint', async () => {
    useUI.setState({ track: 'primary' })
    render(<VocabGame words={pictureWords} roundSize={1} mode="spelling" random={() => .999} />)
    expect(await screen.findByRole('heading', { name: '樱桃' })).toBeVisible()
    expect(screen.queryByAltText(/cherry/i)).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: /使用提示/ }))
    expect(document.body).not.toHaveTextContent(/cherry/i)
  })

  it('practices only due cards once, oldest first, across levels even after a wrong answer', async () => {
    const due = (wordId: string, nextReview: number) => ({ id: wordId, wordId, nextReview, status: 'mastered' as const, correct: 3, total: 3, successfulReviews: 3, interval: 7, lastReview: 1, quality: 2 as const })
    const advanced = { ...words[2], level: 4 as const }
    await db.wordBank.bulkPut([words[0], advanced])
    useProgress.setState({ userWords: [due('explore', 2), due('sail', 1), due('return', Date.now() + 60000)] })
    render(<VocabGame dueOnly roundSize={5} mode="meaning" loadLevels={async levels => {
      expect(levels).toEqual([4, 0])
      return { 0: [words[0], words[1], words[3]], 1: [], 2: [], 3: [], 4: [advanced] }
    }} />)
    expect(await screen.findByRole('heading', { name: 'sail' })).toBeVisible()
    expect(screen.getByRole('list', { name: '2 站航线' })).toBeVisible()
    expect(within(screen.getByRole('group', { name: '答案选项' })).getAllByRole('button')).toHaveLength(4)
    fireEvent.click(screen.getByRole('button', { name: '发现' }))
    await waitFor(() => expect(screen.getByRole('button', { name: /下一站/ })).toBeEnabled())
    fireEvent.keyDown(window, { key: 'Enter' })
    expect(await screen.findByRole('heading', { name: 'explore' })).toBeVisible()
    fireEvent.click(screen.getByRole('button', { name: '探索' }))
    await waitFor(() => expect(screen.getByRole('button', { name: /查看战报/ })).toBeEnabled())
    fireEvent.keyDown(window, { key: 'Enter' })
    expect(await screen.findByText('已抵达 2 站 · 答对 1 题')).toBeVisible()
    expect(screen.getByRole('button', { name: '返回学习舱' })).toBeEnabled()
  })

  it('routes an incorrect definition to meaning guidance in both feedback and saved mistakes', async () => {
    render(<VocabGame words={words} roundSize={5} mode="meaning" random={() => 0.999} />)
    expect(await screen.findByRole('heading', { name: 'explore' })).toBeVisible()
    fireEvent.click(screen.getByRole('button', { name: '发现' }))
    expect(await screen.findByText('词义辨析')).toBeVisible()
    await waitFor(() => expect(useProgress.getState().progress?.mistakes?.[0]?.tag).toBe('word-choice'))
  })

  it('explains offline gaps and grades only the available due word without a chapter score', async () => {
    const reviews = ['missing', 'sail'].map((wordId, i) => ({ id: wordId, wordId, nextReview: i + 1, status: 'learning' as const, correct: 1, total: 1, successfulReviews: 1, interval: 1, lastReview: 1, quality: 2 as const }))
    useProgress.setState({ userWords: reviews })
    await db.userWords.bulkPut(reviews)
    render(<VocabGame dueOnly words={words} mode="meaning" />)
    expect(await screen.findByText(/1 个到期词未缓存/)).toBeVisible()
    expect(screen.getByRole('list', { name: '1 站航线' })).toBeVisible()
    fireEvent.click(screen.getByRole('button', { name: '航行' }))
    const finish = await screen.findByRole('button', { name: /查看战报/ })
    await waitFor(() => expect(finish).toBeEnabled())
    fireEvent.click(finish)
    expect(await screen.findByText(/至少完成 2 题才结算章节星级/)).toBeVisible()
    expect(screen.queryByLabelText('本轮星级')).toBeNull()
    expect((await db.userWords.get('missing'))?.nextReview).toBe(1)
    fireEvent.click(screen.getByRole('button', { name: '继续复习到期词' }))
    expect(await screen.findByText(/本轮到期词暂未缓存/)).toBeVisible()
    expect(screen.queryByRole('group', { name: '答案选项' })).toBeNull()
  })

  it('does not replace an empty review queue with new words', async () => {
    render(<VocabGame dueOnly words={words} />)
    expect(await screen.findByText('暂时没有到期的词')).toBeVisible()
    expect(screen.queryByRole('group', { name: '答案选项' })).toBeNull()
  })

  it('repeats the failed spelling mode on the first question only, preserving the normal plan', async () => {
    useUI.getState().reviewWord('explore', 0, 'spelling')
    render(<VocabGame words={words} mode="meaning" roundSize={5} />)
    const input = await screen.findByRole('textbox')
    expect(screen.getByRole('heading', { name: '探索' })).toBeVisible()
    fireEvent.change(input, { target: { value: 'explore' } })
    fireEvent.click(screen.getByRole('button', { name: '提交拼写' }))
    await waitFor(() => expect(screen.getByRole('button', { name: /下一站/ })).toBeEnabled())
    fireEvent.keyDown(window, { key: 'Enter' })
    expect(await screen.findByRole('group', { name: '答案选项' })).toBeVisible()
    expect(useUI.getState().reviewWordMode).toBeNull()
  })

  it('never substitutes random practice for an unavailable requested word', async () => {
    useUI.setState({ reviewWordId: 'missing' })
    render(<VocabGame words={words} />)
    expect(await screen.findByText(/未找到指定的词条/)).toBeVisible()
    expect(screen.queryByRole('group', { name: '答案选项' })).toBeNull()
    useUI.getState().consumeReviewWord()
  })

  it('can start directly in spelling practice and leaves short rounds free of boss hints', async () => {
    render(<VocabGame words={words} roundSize={5} mode="spelling" />)
    expect(await screen.findByRole('textbox')).toHaveFocus()
    expect(screen.queryByText(/每 10 站/)).toBeNull()
  })

  it('does not answer behind the settings or guide dialog', async () => {
    render(<><VocabGame words={words} /><section role="dialog" aria-modal="true" /></>)
    await screen.findByRole('group', { name: '答案选项' })
    fireEvent.keyDown(window, { key: '1' })
    expect(screen.queryByText(/下一站|查看战报/)).toBeNull()
  })

  it('offers a retry after a failed download without requiring a page reload', async () => {
    let attempt = 0
    render(<VocabGame loadLevels={async () => {
      if (attempt++ === 0) throw new Error('offline')
      return { 0: words, 1: [], 2: [], 3: [], 4: [] }
    }} />)
    fireEvent.click(await screen.findByRole('button', { name: '重试加载词库' }))
    expect(await screen.findByRole('group', { name: '答案选项' })).toBeVisible()
  })

  it('keeps a one-word offline pool playable after a wrong answer reserves a retry', async () => {
    render(<VocabGame words={words.slice(0, 1)} roundSize={6} random={() => .999} />)
    for (let index = 0; index < 2; index++) {
      fireEvent.click(await screen.findByRole('button', { name: /探索/ }))
      const next = screen.getByRole('button', { name: /下一站/ })
      await waitFor(() => expect(next).toBeEnabled())
      fireEvent.click(next)
    }
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'wrong' } })
    fireEvent.click(screen.getByRole('button', { name: '提交拼写' }))
    const next = screen.getByRole('button', { name: /下一站/ })
    await waitFor(() => expect(next).toBeEnabled())
    fireEvent.click(next)
    expect(screen.getByText('第 4 / 6 站')).toBeVisible()
  })

  it('loads a forest review word level outside the current track before selecting a question', async () => {
    useUI.setState({ track: 'primary', reviewWordId: 'forest-word', reviewWordLevel: 4 })
    const requested: number[][] = []
    render(<VocabGame loadLevels={async (levels) => { requested.push(levels); return { 0: [], 1: [], 2: [], 3: [], 4: [] } }} />)
    await waitFor(() => expect(requested).toEqual([[0, 4]]))
  })
  it('selects the requested review word from the loaded route pools', async () => {
    const reviewWord: Word = { id: 'review-level-4', word: 'advance', meaning: 'advance', phonetic: '', example: 'advance steadily', exampleCn: '', level: 4, pos: 'v.' }
    useUI.setState({ track: 'primary', reviewWordId: reviewWord.id, reviewWordLevel: reviewWord.level })
    render(<VocabGame roundSize={1} loadLevels={async (levels) => {
      expect(levels).toEqual([0, 4])
      return { 0: [], 1: [], 2: [], 3: [], 4: [reviewWord] }
    }} />)
    expect(await screen.findByRole('heading', { name: reviewWord.word })).toBeVisible()
  })
  it('reloads and resets the mission when the learning route changes', async () => {
    const primaryWord: Word = { id: 'primary-word', word: 'tiger', meaning: '老虎', phonetic: '', example: '', exampleCn: '', level: 0, pos: 'adj.' }
    const advancedWord: Word = { id: 'advanced-word', word: 'advanced', meaning: 'advanced', phonetic: '', example: '', exampleCn: '', level: 1, pos: 'adj.' }
    useUI.setState({ track: 'primary', reviewWordId: null, reviewWordLevel: null })
    render(<VocabGame roundSize={1} loadLevels={async (levels) => levels.includes(3)
      ? { 0: [], 1: [advancedWord], 2: [], 3: [], 4: [] }
      : { 0: [primaryWord], 1: [], 2: [], 3: [], 4: [] }} />)
    expect(await screen.findByRole('heading', { name: primaryWord.word })).toBeVisible()
    act(() => { useUI.getState().setTrack('advanced') })
    expect(await screen.findByRole('heading', { name: advancedWord.word })).toBeVisible()
  })
  it('accepts a digit exactly once, disables answers, then uses Enter to advance', async () => {
    render(<VocabGame words={words} roundSize={2} random={() => 0.999} />)
    await screen.findByRole('heading', { name: 'explore' })
    const choices = within(screen.getByRole('group', { name: '答案选项' })).getAllByRole('button')
    fireEvent.keyDown(window, { key: '1' })
    fireEvent.keyDown(window, { key: '1' })
    fireEvent.click(choices[0])
    await waitFor(() => expect(useProgress.getState().session.total).toBe(1))
    expect(choices.every(button => button.hasAttribute('disabled'))).toBe(true)
    expect(screen.getByRole('meter', { name: '五连击蓄能' })).toHaveAttribute('aria-valuemax', '5')
    expect((await db.userWords.toArray()).reduce((n, w) => n + w.total, 0)).toBe(1)
    await waitFor(() => expect(screen.getByRole('button', { name: /下一站/ })).toBeEnabled())
    fireEvent.keyDown(window, { key: 'Enter' })
    await screen.findByRole('heading', { name: 'discover' })
    fireEvent.keyDown(window, { key: '2', repeat: true })
    expect(useProgress.getState().session.total).toBe(1)
  })
  it('shows accurate round results and newly unlocked rewards after the configured stop count', async () => {
    render(<VocabGame words={words} roundSize={2} random={() => 0.999} />)
    for (const meaning of ['探索', '发现']) {
      fireEvent.click(await screen.findByRole('button', { name: new RegExp(meaning) }))
      const next = await screen.findByRole('button', { name: /下一站|查看战报/ })
      await waitFor(() => expect(next).toBeEnabled())
      fireEvent.click(next)
    }
    expect(await screen.findByRole('heading', { name: '航程完成' })).toBeVisible()
    expect(screen.getByLabelText('正确率')).toHaveTextContent('100%')
    expect(screen.getByLabelText('本轮最高连击')).toHaveTextContent('2')
    expect(screen.getByLabelText('本轮星级')).toHaveTextContent('3 / 3')
    expect(screen.getByText('初次启航')).toBeVisible()
    expect(screen.getByLabelText('本轮经验')).toHaveTextContent(/(30|40) XP/)
  })
  it('provides a named pronunciation control, an explicit unsupported message, and a single-use hint', async () => {
    render(<VocabGame words={words} random={() => 0.999} />)
    const pronounce = await screen.findByRole('button', { name: '播放单词发音' })
    pronounce.focus()
    expect(pronounce).toHaveFocus()
    fireEvent.click(pronounce)
    expect(screen.getByText(/浏览器暂不支持发音/)).toBeVisible()
    fireEvent.click(screen.getByRole('button', { name: /使用提示/ }))
    expect(screen.getByText('explore together')).toBeVisible()
    expect(screen.getByRole('button', { name: /提示已使用/ })).toBeDisabled()
    expect(screen.getByRole('list', { name: '30 站航线' }).children).toHaveLength(30)
  })
  it('converts an inaudible listening stop into an answerable meaning question', async () => {
    const originalSynthesis = Object.getOwnPropertyDescriptor(window, 'speechSynthesis')
    const originalUtterance = Object.getOwnPropertyDescriptor(window, 'SpeechSynthesisUtterance')
    Object.defineProperty(window, 'SpeechSynthesisUtterance', { configurable: true, value: class {} })
    Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: { cancel() {}, speak() { throw new Error('voice unavailable') } } })
    try {
      render(<VocabGame words={words} roundSize={3} random={() => 0.999} />)
      fireEvent.click(await screen.findByRole('button', { name: new RegExp(words[0].meaning) }))
      const next = await screen.findByRole('button', { name: /下一站/ })
      await waitFor(() => expect(next).toBeEnabled())
      fireEvent.click(next)

      expect(screen.queryByRole('heading', { name: 'discover' })).toBeNull()
      fireEvent.click(screen.getByRole('button', { name: '听发音' }))

      expect(await screen.findByRole('heading', { name: 'discover' })).toBeVisible()
      expect(screen.getByRole('button', { name: new RegExp(words[1].meaning) })).toBeEnabled()
      expect(useProgress.getState().session.total).toBe(1)
    } finally {
      if (originalSynthesis) Object.defineProperty(window, 'speechSynthesis', originalSynthesis)
      else delete (window as unknown as { speechSynthesis?: SpeechSynthesis }).speechSynthesis
      if (originalUtterance) Object.defineProperty(window, 'SpeechSynthesisUtterance', originalUtterance)
      else delete (window as unknown as { SpeechSynthesisUtterance?: typeof SpeechSynthesisUtterance }).SpeechSynthesisUtterance
    }
  })
  it('does not skip or resubmit a failed save and resumes after the original operation retries', async () => {
    render(<VocabGame words={words} roundSize={1} random={() => 0.999} />)
    const choice = await screen.findByRole('button', { name: /探索/ })
    const fail = () => { throw new Error('disk full') }
    db.progress.hook('updating', fail)
    try {
      fireEvent.click(choice)
      await waitFor(() => expect(useProgress.getState().saveError).toBeTruthy())
      expect(screen.getByRole('button', { name: /查看战报/ })).toBeDisabled()
      fireEvent.keyDown(window, { key: 'Enter' })
      expect(screen.queryByRole('heading', { name: '航程完成' })).toBeNull()
    } finally { db.progress.hook('updating').unsubscribe(fail) }
    await act(async () => { await useProgress.getState().retrySave() })
    await waitFor(() => expect(screen.getByRole('button', { name: /查看战报/ })).toBeEnabled())
    fireEvent.keyDown(window, { key: 'Enter' })
    expect(await screen.findByRole('heading', { name: '航程完成' })).toBeVisible()
    expect((await db.userWords.get('explore'))?.total).toBe(1)
  })
  it('keeps a missed word out of normal selection until its reserved retry stop', async () => {
    render(<VocabGame words={words.slice(0, 3)} roundSize={5} random={() => 0.999} />)
    await screen.findByRole('heading', { name: 'explore' })
    const advanceWhenSaved = async () => {
      const next = await screen.findByRole('button', { name: /下一站|查看战报/ })
      await waitFor(() => expect(next).toBeEnabled())
      fireEvent.click(next)
    }
    const wrong = within(screen.getByRole('group', { name: '答案选项' })).getAllByRole('button').find(button => !button.textContent?.includes('探索'))!
    fireEvent.click(wrong)
    await waitFor(() => expect(useProgress.getState().session.total).toBe(1))
    await advanceWhenSaved()
    await screen.findByRole('heading', { name: 'discover' })
    fireEvent.click(screen.getByRole('button', { name: '发现' }))
    await waitFor(() => expect(useProgress.getState().session.total).toBe(2))
    await advanceWhenSaved()
    await screen.findByRole('heading', { name: '航行' })
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'sail' } })
    fireEvent.click(screen.getByRole('button', { name: '提交拼写' }))
    await waitFor(() => expect(useProgress.getState().session.total).toBe(3))
    await advanceWhenSaved()
    expect(await screen.findByRole('heading', { name: /discover|sail/ })).toBeVisible()
    expect(screen.queryByRole('heading', { name: 'explore' })).toBeNull()
    const duplicate = screen.getByRole('heading').textContent === 'discover' ? '发现' : '航行'
    fireEvent.click(screen.getByRole('button', { name: duplicate }))
    await waitFor(() => expect(useProgress.getState().session.total).toBe(4))
    await advanceWhenSaved()
    await screen.findByRole('heading', { name: 'explore' })
    fireEvent.click(screen.getByRole('button', { name: '探索' }))
    await waitFor(() => expect(useProgress.getState().session.total).toBe(5))
    expect((await db.userWords.get('explore'))?.total).toBe(2)
  })
  it('supports skip-known shortcut and lets learners retry missed words from RoundSummary', async () => {
    render(<VocabGame words={words} roundSize={2} mode="meaning" random={() => 0.999} />)
    await screen.findByRole('heading', { name: 'explore' })
    // Mark first word as known (skip-known)
    fireEvent.click(screen.getByRole('button', { name: /已掌握/ }))
    await waitFor(async () => expect((await db.userWords.get('explore'))?.status).toBe('mastered'))
    // Second word: answer incorrectly to trigger retry-missed CTA in RoundSummary
    await screen.findByRole('heading', { name: 'discover' })
    fireEvent.click(screen.getByRole('button', { name: '探索' }))
    const finish = await screen.findByRole('button', { name: /查看战报/ })
    await waitFor(() => expect(finish).toBeEnabled())
    fireEvent.click(finish)
    expect(await screen.findByRole('heading', { name: '航程完成' })).toBeVisible()
    expect(screen.getByText(/熟词跳过 1 个/)).toBeVisible()
    const retryMissed = screen.getByRole('button', { name: /重练本轮错题（1）/ })
    expect(retryMissed).toBeVisible()
    fireEvent.click(retryMissed)
    expect(await screen.findByRole('heading', { name: 'discover' })).toBeVisible()
  })

  it('renders live character slots while typing in spelling mode', async () => {
    render(<VocabGame words={words} roundSize={1} mode="spelling" random={() => 0.999} />)
    const input = await screen.findByRole('textbox')
    fireEvent.change(input, { target: { value: 'exz' } })
    expect(document.querySelectorAll('.spelling-slot.is-match')).toHaveLength(2)
    expect(document.querySelectorAll('.spelling-slot.is-mismatch')).toHaveLength(1)
  })

  it('finishes all 30 stops with spelling, three bosses, continuous combo and a fresh restart', async () => {
    render(<VocabGame words={words} random={() => 0.999} />)
    for (let stop = 1; stop <= 30; stop += 1) {
      await screen.findByText('第 ' + stop + ' / 30 站')
      if (stop % 10 === 0) expect(screen.getByText('BOSS · 第 ' + stop + ' 站首领挑战')).toBeVisible()
      if (stop % 3 === 0) {
        const prompt = screen.getAllByRole('heading').find(heading => words.some(word => word.meaning === heading.textContent))!
        const word = words.find(word => word.meaning === prompt.textContent)!
        fireEvent.change(screen.getByRole('textbox'), { target: { value: '  ' + word.word.toUpperCase() + '  ' } })
        // Digits in a spelling field are typing, never a multiple-choice shortcut.
        fireEvent.keyDown(screen.getByRole('textbox'), { key: '1' })
        fireEvent.click(screen.getByRole('button', { name: '提交拼写' }))
      } else {
        const word = words.find(word => screen.queryByRole('heading', { name: word.word }))!
        fireEvent.click(screen.getByRole('button', { name: word.meaning }))
      }
      const next = screen.getByRole('button', { name: /下一站|查看战报/ })
      await waitFor(() => expect(next).toBeEnabled())
      expect(useProgress.getState().combo.combo).toBe(stop)
      fireEvent.click(next)
    }
    expect(await screen.findByRole('heading', { name: '航程完成' })).toBeVisible()
    expect(screen.getByLabelText('本轮最高连击')).toHaveTextContent('30')
    expect(screen.getByText('连击之星')).toBeVisible()
    fireEvent.click(screen.getByRole('button', { name: '再启一段航程' }))
    await screen.findByText('第 1 / 30 站')
    expect((await db.sessions.toArray())[0]).toMatchObject({ total: 30, correct: 30, comboMax: 30 })
    expect(useProgress.getState().session.total).toBe(0)
  })
})
