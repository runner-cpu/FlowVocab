import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { db } from '../../../store/db'
import { useProgress } from '../../../store/progressStore'
import { useUI } from '../../../store/gameStore'
import ReadingGame from './ReadingGame'

beforeEach(async () => {
  await db.delete()
  await db.open()
  await useProgress.getState().init()
  useUI.setState({ track: 'cet', reviewTarget: null })
})

afterEach(async () => {
  cleanup()
  await db.delete()
})

describe('graded English reading experience', () => {
  it('renders English passage, toggles Chinese translation, and lets learners look up and collect words', async () => {
    await db.wordBank.put({
      id: 'ecdict-basement',
      word: 'basement',
      phonetic: '/ˈbeɪsmənt/',
      meaning: 'n. 地下室',
      example: 'The basement is cool.',
      exampleCn: '',
      level: 0,
      pos: 'noun',
      source: 'ecdict'
    })
    render(<ReadingGame />)
    fireEvent.click(screen.getByRole('button', { name: /校园谜团/ }))

    expect(document.querySelector('.story-passage')?.textContent).toMatch(/basement/i)
    expect(screen.queryByText(/傍晚时分/)).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: /对照译文/ }))
    expect(screen.getByText(/傍晚时分/)).toBeVisible()

    fireEvent.click(screen.getByRole('button', { name: 'basement' }))
    expect(await screen.findByRole('button', { name: /加入生词本/ })).toBeVisible()
    fireEvent.click(screen.getByRole('button', { name: /加入生词本/ }))
    await waitFor(() => expect(screen.getByRole('button', { name: /已在复习队列/ })).toBeDisabled())
    expect((await db.userWords.get('ecdict-basement'))?.status).toBe('learning')
  })

  it('shows ErrorCard on wrong reading quiz and lets learner advance manually after correct answer', async () => {
    render(<ReadingGame />)
    fireEvent.click(screen.getByRole('button', { name: /校园谜团/ }))
    fireEvent.click(screen.getByRole('button', { name: /走下地下室/ }))
    fireEvent.click(screen.getByRole('button', { name: /去三楼找钥匙/ }))

    fireEvent.click(screen.getByRole('button', { name: /It is wide open/ }))
    expect(document.querySelector('.error-card')).not.toBeNull()
    fireEvent.click(screen.getByRole('button', { name: '重新作答' }))
    expect(document.querySelector('.error-card')).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: /It is locked/ }))
    const nextBtn = await screen.findByRole('button', { name: /继续故事/ })
    fireEvent.click(nextBtn)
    expect(document.querySelector('.story-passage')?.textContent).toMatch(/Secrets of the School/i)
  })
})
