import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

async function loadStore(hash: string) {
  vi.resetModules()
  window.location.hash = hash
  const module = await import('./gameStore')
  return module.useUI
}

describe('hash navigation', () => {
  beforeEach(() => {
    window.location.hash = ''
    window.localStorage.clear()
  })

  afterEach(() => vi.restoreAllMocks())

  it('remains usable when browser preferences cannot be read or saved', async () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new DOMException('Blocked', 'SecurityError') })
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new DOMException('Full', 'QuotaExceededError') })
    const useUI = await loadStore('#/home')
    expect(() => useUI.getState().toggleTheme()).not.toThrow()
    expect(() => useUI.getState().setTrack('cet')).not.toThrow()
    expect(() => useUI.getState().closeGuide()).not.toThrow()
    expect(useUI.getState()).toMatchObject({ track: 'cet', guideOpen: false })
  })

  it('does not treat the skip-link fragment as a missing route', async () => {
    const useUI = await loadStore('#/module/reading')
    window.location.hash = '#main-content'
    window.dispatchEvent(new HashChangeEvent('hashchange'))
    expect(useUI.getState().page).toBe('reading')
  })

  it('opens the standalone notebook directly, with no pending question', async () => {
    const ui = await loadStore('#/mistakes')
    expect(ui.getState()).toMatchObject({ page: 'mistakes', reviewWordId: null, reviewWordMode: null })
  })

  it('opens a module directly from its hash route', async () => {
    const useUI = await loadStore('#/module/listening')

    expect(useUI.getState().page).toBe('listening')
  })

  it('treats the root hash as the home route', async () => {
    const useUI = await loadStore('#/')

    expect(useUI.getState().page).toBe('home')
  })

  it('follows browser back and forward hash changes', async () => {
    const useUI = await loadStore('#/home')

    window.location.hash = '#/dashboard'
    window.dispatchEvent(new HashChangeEvent('hashchange'))
    expect(useUI.getState().page).toBe('dashboard')

    window.location.hash = '#/module/reading'
    window.dispatchEvent(new HashChangeEvent('hashchange'))
    expect(useUI.getState().page).toBe('reading')
  })

  it('marks an unknown module route as not found', async () => {
    const useUI = await loadStore('#/module/unknown')

    expect(useUI.getState().page).toBe('not-found')
  })

  it('writes the route when navigating through go', async () => {
    const useUI = await loadStore('#/home')

    useUI.getState().go('dashboard')

    expect(useUI.getState().page).toBe('dashboard')
    expect(window.location.hash).toBe('#/dashboard')
  })

  it('starts without a blocking guide and retains the plan but not the review request across navigation', async () => {
    const ui = await loadStore('#/home')
    expect(ui.getState()).toMatchObject({ guideOpen: false, vocabPlan: { size: 5, mode: 'mixed' } })
    ui.getState().setVocabPlan({ size: 10, mode: 'spelling' })
    ui.getState().reviewDue()
    window.dispatchEvent(new HashChangeEvent('hashchange'))
    expect(ui.getState()).toMatchObject({ page: 'vocab', dueOnly: true })
    ui.getState().go('home')
    expect(ui.getState().dueOnly).toBe(false)
    expect((await loadStore('#/home')).getState().vocabPlan).toEqual({ size: 10, mode: 'spelling' })
  })

  it('opens vocabulary review for the selected fragile word', async () => {
    const useUI = await loadStore('#/dashboard')

    useUI.getState().reviewWord('fragile-word')

    expect(useUI.getState().page).toBe('vocab')
    expect(useUI.getState().reviewWordId).toBe('fragile-word')
    expect(window.location.hash).toBe('#/module/vocab')
  })
})

describe('URL query deep links', () => {
  it('parses deck, mode, due and collect query parameters from hash routes', async () => {
    const ui = await loadStore('#/module/vocab?deck=programmer-core&mode=spelling&due=1')
    expect(ui.getState().page).toBe('vocab')
    expect(ui.getState().dueOnly).toBe(true)
    expect(ui.getState().vocabPlan.mode).toBe('spelling')

    const mod = await import('./gameStore')
    expect(mod.parseHashRoute('#/module/vocab?collect=resilient').query.collect).toBe('resilient')
  })
})
