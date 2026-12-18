import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, it } from 'vitest'
import Home from './Home'
import { useProgress, emptyDaily } from '../store/progressStore'
import { useUI } from '../store/gameStore'
import { dayKey } from '../engine/forget'

beforeEach(() => {
  useUI.setState({ track: 'middle-high', page: 'home', dueOnly: false, vocabPlan: { mode: 'mixed', size: 5 } })
  useProgress.setState({ profile: null, planet: null, progress: null, userWords: [], daily: emptyDaily(dayKey(Date.now())) })
})
afterEach(cleanup)

it('does not complete a five-answer journey after only one answer', () => {
  useProgress.setState({ daily: { ...emptyDaily(dayKey(Date.now())), modules: { vocab: 1, grammar: 0, sentence: 0, listening: 0, writing: 0, reading: 0 } } })
  render(<Home />)
  const journey = screen.getByRole('region', { name: '今日旅程' })
  expect(within(journey).getByRole('button', { name: /5/ })).not.toHaveTextContent('已完成')
})

it('does not show yesterday’s XP or completed journey as today’s progress', () => {
  useProgress.setState({ daily: { ...emptyDaily('2020-01-01'), xp: 999, modules: { vocab: 9, grammar: 2, sentence: 3, listening: 1, writing: 0, reading: 0 } } })
  render(<Home />)
  expect(screen.getByText('再获得 100 XP')).toBeVisible()
  expect(within(screen.getByRole('region', { name: '今日旅程' })).queryByText('已完成')).toBeNull()
})

it('offers an available journey on the primary route and includes due mastered words', () => {
  useUI.setState({ track: 'primary' })
  useProgress.setState({ userWords: [{ id: 'due', wordId: 'due', status: 'mastered', nextReview: 1, lastReview: 1, interval: 30, correct: 3, total: 3, quality: 2, successfulReviews: 3 }] })
  render(<Home />)
  expect(within(screen.getByRole('region', { name: '今日旅程' })).queryByRole('button', { name: /句子/ })).toBeNull()
  expect(screen.getByText('1 张记忆卡正在等你')).toBeVisible()
  expect(screen.getByText(/0\/4 今日已探索/)).toBeVisible()
  fireEvent.click(screen.getByRole('button', { name: /开始复习/ }))
  expect(useUI.getState()).toMatchObject({ page: 'vocab', dueOnly: true })
})

it('shows the knowledge-structure map on the home page for the active route', () => {
  useUI.setState({ track: 'primary' })
  render(<Home />)
  const table = screen.getByRole('table')
  expect(within(table).getByText(/小学启蒙：开放 4 个模块/)).toBeInTheDocument()
})

it('launches the selected plan from the first screen', () => {
  render(<Home />)
  fireEvent.click(screen.getByRole('button', { name: '10 题' }))
  fireEvent.click(screen.getByRole('button', { name: '拼写' }))
  fireEvent.click(screen.getByRole('button', { name: /开始拼写 · 10 题/ }))
  expect(useUI.getState()).toMatchObject({ page: 'vocab', dueOnly: false, vocabPlan: { size: 10, mode: 'spelling' } })
})

it('opens the standalone mistake notebook without going through the charts dashboard', () => {
  render(<Home />)
  fireEvent.click(screen.getByRole('button', { name: /错题本/ }))
  expect(useUI.getState().page).toBe('mistakes')
  expect(window.location.hash).toBe('#/mistakes')
})
