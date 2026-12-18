import { act, cleanup, render, renderHook, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useServiceWorkerUpdate } from './useServiceWorkerUpdate'
import UpdateBanner from '../components/system/UpdateBanner'

function mockWorker() {
  return {
    postMessage: vi.fn()
  } as unknown as ServiceWorker
}

afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.restoreAllMocks() })

describe('useServiceWorkerUpdate', () => {
  it('stays idle when service workers are unavailable', () => {
    vi.stubGlobal('navigator', {})
    function Probe() {
      const { updateReady } = useServiceWorkerUpdate()
      return <p>{updateReady ? 'ready' : 'idle'}</p>
    }
    render(<Probe />)
    expect(screen.getByText('idle')).toBeVisible()
  })

  it('keeps a first visit intact on initial claim and reloads once on a later update', () => {
    const worker = Object.assign(new EventTarget(), {
      controller: null as ServiceWorker | null,
      getRegistration: async () => undefined,
    })
    vi.stubGlobal('navigator', { serviceWorker: worker })
    const reload = vi.fn()
    renderHook(() => useServiceWorkerUpdate(reload))
    worker.controller = mockWorker()
    worker.dispatchEvent(new Event('controllerchange'))
    expect(reload).not.toHaveBeenCalled()
    worker.controller = mockWorker()
    worker.dispatchEvent(new Event('controllerchange'))
    worker.dispatchEvent(new Event('controllerchange'))
    expect(reload).toHaveBeenCalledTimes(1)
  })

  it('reloads a previously controlled page when a newer worker takes over', () => {
    const worker = Object.assign(new EventTarget(), { controller: mockWorker(), getRegistration: async () => undefined })
    vi.stubGlobal('navigator', { serviceWorker: worker })
    const reload = vi.fn()
    renderHook(() => useServiceWorkerUpdate(reload))
    worker.controller = mockWorker()
    worker.dispatchEvent(new Event('controllerchange'))
    expect(reload).toHaveBeenCalledTimes(1)
  })

  it('observes an update that was already installing when the page mounted', async () => {
    const installing = Object.assign(new EventTarget(), { state: 'installing', postMessage: vi.fn() })
    const registration = Object.assign(new EventTarget(), { installing, waiting: null })
    const serviceWorker = Object.assign(new EventTarget(), {
      controller: mockWorker(), getRegistration: async () => registration
    })
    vi.stubGlobal('navigator', { serviceWorker })
    const { result } = renderHook(() => useServiceWorkerUpdate())
    await act(async () => {})
    expect(result.current.updateReady).toBe(false)
    act(() => {
      installing.state = 'installed'
      installing.dispatchEvent(new Event('statechange'))
    })
    expect(result.current.updateReady).toBe(true)
    result.current.applyUpdate()
    expect(installing.postMessage).toHaveBeenCalledWith({ type: 'SKIP_WAITING' })
  })

  it('defers the update banner until the user has left the exercise', async () => {
    const waiting = mockWorker()
    const registration = Object.assign(new EventTarget(), { installing: null, waiting })
    const serviceWorker = Object.assign(new EventTarget(), {
      controller: mockWorker(), getRegistration: async () => registration
    })
    vi.stubGlobal('navigator', { serviceWorker })
    const view = render(<UpdateBanner deferred />)
    await act(async () => {})
    expect(screen.queryByRole('button', { name: '立即更新' })).not.toBeInTheDocument()
    expect(waiting.postMessage).not.toHaveBeenCalled()
    view.rerender(<UpdateBanner deferred={false} />)
    expect(await screen.findByRole('button', { name: '立即更新' })).toBeVisible()
  })

  it('reports a waiting worker and asks it to activate on demand', async () => {
    const worker = mockWorker()
    const registration = {
      waiting: worker,
      installing: null,
      addEventListener: () => {},
      removeEventListener: () => {}
    }
    vi.stubGlobal('navigator', {
      serviceWorker: {
        controller: {},
        getRegistration: async () => registration,
        addEventListener: () => {},
        removeEventListener: () => {}
      }
    })
    function Probe() {
      const { updateReady, applyUpdate } = useServiceWorkerUpdate()
      return <button onClick={applyUpdate}>{updateReady ? 'ready' : 'idle'}</button>
    }
    render(<Probe />)
    const button = await screen.findByRole('button', { name: 'ready' })
    button.click()
    expect(worker.postMessage).toHaveBeenCalledWith({ type: 'SKIP_WAITING' })
  })
})
