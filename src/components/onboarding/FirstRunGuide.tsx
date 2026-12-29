import { BarChart3, Keyboard, Map, Route, X } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { useUI } from '../../store/gameStore'

const FOCUSABLE = 'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

export default function FirstRunGuide() {
  const open = useUI((state) => state.guideOpen)
  const close = useUI((state) => state.closeGuide)
  const go = useUI((state) => state.go)
  const closeButton = useRef<HTMLButtonElement>(null)
  const opener = useRef<HTMLElement | null>(null)
  const inertNodes = useRef<Array<{ node: HTMLElement; inert: string | null; ariaHidden: string | null }>>([])

  useEffect(() => {
    if (!open) return
    const backdrop = document.querySelector<HTMLElement>('.guide-backdrop')
    const app = backdrop?.closest<HTMLElement>('.app')
    const nodes = app ? Array.from(app.children).filter((node): node is HTMLElement => node instanceof HTMLElement && node !== backdrop) : []
    inertNodes.current = nodes.map((node) => ({ node, inert: node.getAttribute('inert'), ariaHidden: node.getAttribute('aria-hidden') }))
    opener.current = document.activeElement instanceof HTMLElement && document.activeElement !== document.body
      ? document.activeElement
      : nodes[0]?.querySelector<HTMLElement>(FOCUSABLE) ?? null
    nodes.forEach((node) => { node.setAttribute('inert', ''); node.setAttribute('aria-hidden', 'true') })
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    closeButton.current?.focus()
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { event.preventDefault(); close(); return }
      if (event.key !== 'Tab') return
      const dialog = document.querySelector<HTMLElement>('.first-run-guide')
      const focusables = dialog ? Array.from(dialog.querySelectorAll<HTMLElement>(FOCUSABLE)) : []
      if (!focusables.length) return
      const first = focusables[0]
      const last = focusables[focusables.length - 1]
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus() }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus() }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      document.body.style.overflow = previousOverflow
      inertNodes.current.forEach(({ node, inert, ariaHidden }) => {
        if (inert === null) node.removeAttribute('inert')
        else node.setAttribute('inert', inert)
        if (ariaHidden === null) node.removeAttribute('aria-hidden')
        else node.setAttribute('aria-hidden', ariaHidden)
      })
      inertNodes.current = []
      opener.current?.focus()
    }
  }, [open, close])

  if (!open) return null

  return <div className="guide-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) close() }}>
    <section className="first-run-guide" role="dialog" aria-modal="true" aria-labelledby="first-run-title">
      <button ref={closeButton} className="guide-close" aria-label="关闭新手指南" onClick={close}><X size={18} aria-hidden="true" /></button>
      <span className="guide-kicker">FLOWVOCAB EXPEDITION</span><h2 id="first-run-title">选择你的第一条航线</h2><p>首页可选题量和题型。每答完一题，学习记录就会保存到当前浏览器。</p>
      <div className="guide-steps">
        <div><Map aria-hidden="true" /><strong>航线地图</strong><span>按顺序点亮灯塔，或从训练场直接进入已开放的模块。</span></div>
        <div><Route aria-hidden="true" /><strong>关卡结算</strong><span>至少答两题才结算章节星级。重练保留最好成绩，提升星级可补领星尘。</span></div>
        <div><Keyboard aria-hidden="true" /><strong>快捷键</strong><span>带数字标记的选项可用数字键选择。词汇答题后按 Enter 继续，拼写时按 Enter 提交。</span></div>
        <div><BarChart3 aria-hidden="true" /><strong>离线学习</strong><span>首次使用请联网加载题库。离线时可使用已缓存的内容，语音功能取决于设备和网络。</span></div>
      </div>
      <div className="guide-actions"><button className="btn btn-ghost" onClick={() => { close(); go('dashboard') }}>先看成长图谱</button><button className="btn btn-primary" onClick={() => { close(); go('home', 'route-map') }}>前往航线地图</button></div>
    </section>
  </div>
}

