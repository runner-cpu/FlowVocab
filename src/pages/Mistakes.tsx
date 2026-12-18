import { useEffect, useRef } from 'react'
import { ArrowLeft, BarChart3 } from 'lucide-react'
import { useUI } from '../store/gameStore'
import MistakeReview from '../components/dashboard/MistakeReview'
import './Mistakes.css'

/** 直接回练不需要挂载图表、星球或热力图。 */
export default function Mistakes() {
  const go = useUI(state => state.go)
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => { heading.current?.focus() }, [])
  return <div className="notebook-page">
    <div className="notebook-nav">
      <button className="back-link" onClick={() => go('home')}><ArrowLeft size={17} aria-hidden />返回首页</button>
      <button className="back-link" onClick={() => go('dashboard')}><BarChart3 size={17} aria-hidden />成长图谱</button>
    </div>
    <h1 ref={heading} tabIndex={-1} id="mistake-title">错题本</h1>
    <MistakeReview />
  </div>
}
