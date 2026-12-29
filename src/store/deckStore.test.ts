import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { db } from './db'
import { useDecks } from './deckStore'

beforeEach(async () => {
  window.localStorage.clear()
  await db.delete()
  await db.open()
  useDecks.setState({ activeDeckId: 'track-default', customDecks: [], loaded: false })
})

afterEach(async () => { await db.delete() })

describe('multi-deck store', () => {
  it('serves built-in programmer deck and persists imported custom & article decks', async () => {
    const devWords = await useDecks.getState().getDeckWords('programmer-core', null)
    expect(devWords?.length).toBeGreaterThanOrEqual(50)

    const custom = await useDecks.getState().createCustomDeck('IELTS Core', ['resilient,有韧性的', 'pragmatic,务实的'].join('\n'))
    expect(custom.words).toHaveLength(2)
    expect(useDecks.getState().activeDeckId).toBe(custom.id)

    const article = await useDecks.getState().createDeckFromArticle('Tech Note', 'Deterministic architecture improves persistence and resilience.')
    expect(article.words.length).toBeGreaterThanOrEqual(3)
    expect(useDecks.getState().listDecks().some((d) => d.id === article.id)).toBe(true)

    await useDecks.getState().deleteCustomDeck(article.id)
    expect(useDecks.getState().activeDeckId).toBe('track-default')
  })
})
