import { useState } from 'react'
import { RefreshCw, X } from 'lucide-react'
import { useServiceWorkerUpdate } from '../../hooks/useServiceWorkerUpdate'

/** 先让学习者完成手上的题目，再决定何时切换到已安装的新版本。 */
export default function UpdateBanner({ deferred }: { deferred: boolean }) {
  const { updateReady, applyUpdate } = useServiceWorkerUpdate()
  const [dismissed, setDismissed] = useState(false)
  if (deferred || !updateReady || dismissed) return null
  return <div className="update-banner" role="status" aria-live="polite">
    <RefreshCw size={16} aria-hidden="true" />
    <span>发现新版本。更新会刷新所有微光港页面，请先完成练习。</span>
    <button className="btn btn-ghost" onClick={applyUpdate}>立即更新</button>
    <button className="update-banner-later" onClick={() => setDismissed(true)} aria-label="稍后更新"><X size={15} aria-hidden="true" /></button>
  </div>
}
