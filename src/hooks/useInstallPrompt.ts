import { useCallback, useState, useSyncExternalStore } from 'react'

/** Chrome / Edge 在可安装时派发的事件；TS 的 DOM lib 还没有内置这个类型。 */
interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

export type InstallState =
  /** 已经以独立窗口（桌面/主屏图标）运行 */
  | 'installed'
  /** 浏览器提供了安装入口，可以一键安装 */
  | 'available'
  /** 浏览器不派发安装事件（如 iOS Safari），需要按手动手册操作 */
  | 'manual'

let promptEvent: InstallPromptEvent | null = null
let installed = false
let listenersReady = false
const listeners = new Set<() => void>()

function isStandalone(): boolean {
  if (typeof window === 'undefined') return false
  if (window.matchMedia?.('(display-mode: standalone)').matches) return true
  // iOS Safari 用 navigator.standalone 表示「已添加到主屏」。
  return (navigator as Navigator & { standalone?: boolean }).standalone === true
}

function notify() {
  for (const listener of listeners) listener()
}

/**
 * 监听器在应用模块加载时就启动，而不是等设置面板第一次打开。
 * beforeinstallprompt 只派发一次；如果等懒加载面板再监听，安装入口会永久丢失。
 */
function ensureListeners() {
  if (typeof window === 'undefined' || listenersReady) return
  listenersReady = true
  installed = isStandalone()
  const onPrompt = (event: Event) => {
    event.preventDefault()
    promptEvent = event as InstallPromptEvent
    notify()
  }
  const onInstalled = () => {
    promptEvent = null
    installed = true
    notify()
  }
  window.addEventListener('beforeinstallprompt', onPrompt)
  window.addEventListener('appinstalled', onInstalled)
}

function subscribe(listener: () => void) {
  ensureListeners()
  listeners.add(listener)
  return () => listeners.delete(listener)
}

function snapshot(): InstallState {
  if (installed || isStandalone()) return 'installed'
  return promptEvent ? 'available' : 'manual'
}

ensureListeners()

/**
 * 安装到桌面/主屏的能力探测。
 *
 * 为什么要有这个 hook：作品的主打卖点之一是「免安装、可离线」，
 * 但浏览器不会主动告诉用户能安装，iOS 更是完全没有安装事件。
 * 设置面板据此给出「一键安装」或「分享 → 添加到主屏幕」的具体步骤，
 * 让评委在自己设备上真的能装起来。
 */
export function useInstallPrompt() {
  const state = useSyncExternalStore(subscribe, snapshot, () => 'manual' as InstallState)
  const [pending, setPending] = useState(false)

  const install = useCallback(async (): Promise<'accepted' | 'dismissed' | 'unavailable'> => {
    const current = promptEvent
    if (!current) return 'unavailable'
    setPending(true)
    try {
      await current.prompt()
      const { outcome } = await current.userChoice
      promptEvent = null
      if (outcome === 'accepted') installed = true
      notify()
      return outcome
    } catch {
      return 'unavailable'
    } finally {
      setPending(false)
    }
  }, [])

  return { state, install, pending }
}
