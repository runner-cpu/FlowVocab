import { useEffect } from 'react'
import { useUI } from '../store/gameStore'

/** 在目标页面完成挂载后再定位，包含首次懒加载与同页跳转。 */
export function usePageAnchor(page: 'home') {
  const anchor = useUI(state => state.anchor)
  useEffect(() => {
    if (!anchor || useUI.getState().page !== page) return
    const target = document.getElementById(anchor)
    if (target) {
      target.focus({ preventScroll: true })
      target.scrollIntoView?.({ block: 'start' })
    }
    useUI.setState({ anchor: null })
  }, [anchor, page])
}
