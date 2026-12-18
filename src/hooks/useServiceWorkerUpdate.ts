import { useCallback, useEffect, useRef, useState } from 'react'

const reloadPage = () => window.location.reload()

/** 首次安装只接管页面，后续更新才刷新。练习中的标签页可以选择稍后更新。 */
export function useServiceWorkerUpdate(reload = reloadPage) {
  const [waiting, setWaiting] = useState<ServiceWorker | null>(null)
  const reloading = useRef(false)

  useEffect(() => {
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return
    let controlled = !!navigator.serviceWorker.controller
    let cancelled = false
    let registration: ServiceWorkerRegistration | null = null
    let installing: ServiceWorker | null = null
    const onInstallState = () => {
      if (cancelled || !navigator.serviceWorker.controller || installing?.state !== 'installed') return
      setWaiting(registration?.waiting ?? installing)
    }
    const onUpdateFound = () => {
      installing?.removeEventListener('statechange', onInstallState)
      installing = registration?.installing ?? null
      installing?.addEventListener('statechange', onInstallState)
      onInstallState()
    }
    const onControllerChange = () => {
      if (reloading.current || !navigator.serviceWorker.controller) return
      // 首次 clients.claim() 也会触发 controllerchange，重载会丢失刚输入的第一题。
      if (!controlled) {
        controlled = true
        return
      }
      reloading.current = true
      reload()
    }

    // 注册可能晚于组件挂载（main.tsx 在 load 后才 register），
    // 所以先查已有注册，没有再等 ready。
    navigator.serviceWorker.getRegistration()
      .then((reg) => reg ?? navigator.serviceWorker.ready)
      .then((reg) => {
        if (cancelled) return
        registration = reg
        if (reg.waiting && navigator.serviceWorker.controller) setWaiting(reg.waiting)
        reg.addEventListener('updatefound', onUpdateFound)
        // 注册和页面初始化并行，挂载时可能已经错过 updatefound。
        onUpdateFound()
      })
      .catch(() => undefined)

    // 浏览器默认最多 24 小时才检查 sw.js；页面回到前台时补一次。
    const check = () => {
      if (document.visibilityState !== 'visible') return
      void registration?.update().catch(() => undefined)
    }
    const timer = window.setInterval(check, 60 * 60 * 1000)
    document.addEventListener('visibilitychange', check)
    navigator.serviceWorker.addEventListener('controllerchange', onControllerChange)

    return () => {
      cancelled = true
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', check)
      registration?.removeEventListener('updatefound', onUpdateFound)
      installing?.removeEventListener('statechange', onInstallState)
      navigator.serviceWorker.removeEventListener('controllerchange', onControllerChange)
    }
  }, [reload])

  const applyUpdate = useCallback(() => {
    waiting?.postMessage({ type: 'SKIP_WAITING' })
  }, [waiting])

  return { updateReady: waiting !== null, applyUpdate }
}
