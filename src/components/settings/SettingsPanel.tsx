import { useEffect, useRef, useState } from 'react'
import { Download, RotateCcw, Upload, X } from 'lucide-react'
import { useProgress } from '../../store/progressStore'
import { exportProgressBackup, importProgressBackup, resetProgress } from '../../store/backup'
import AboutSection from './AboutSection'
import OfflineWordBank from './OfflineWordBank'
import DeckManagerPanel from './DeckManagerPanel'
import CloudSyncPanel from './CloudSyncPanel'
import ByokAiPanel from './ByokAiPanel'
import { readSchedulerMode, saveSchedulerMode, type SchedulerMode } from '../../store/preferences'

const MAX_BACKUP_BYTES = 10 * 1024 * 1024

export default function SettingsPanel({ onClose, opener }: { onClose: () => void; opener?: HTMLElement | null }) {
  const profile = useProgress((state) => state.profile)
  const planet = useProgress((state) => state.planet)
  const updateSettings = useProgress((state) => state.updateSettings)
  const updateDailyGoal = useProgress((state) => state.updateDailyGoal)
  const durable = useProgress((state) => state.durableStorage)
  const [resetting, setResetting] = useState(false)
  const [resetInFlight, setResetInFlight] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [scheduler, setScheduler] = useState<SchedulerMode>(() => readSchedulerMode())
  const file = useRef<HTMLInputElement>(null)
  const dialog = useRef<HTMLElement>(null)
  const inerted = useRef<{ element: HTMLElement; hadAttribute: boolean }[]>([])
  const restoreBackground = () => {
    for (const { element, hadAttribute } of inerted.current) {
      if (!hadAttribute) element.removeAttribute('inert')
    }
    inerted.current = []
  }
  const close = () => { restoreBackground(); onClose(); opener?.focus() }

  useEffect(() => {
    const backdrop = dialog.current?.parentElement
    if (!backdrop) return
    // The real app renders the modal as a direct child of .app. Tests and
    // embedders may wrap it in a render container, so climb to a safe sibling
    // boundary instead of assuming a single DOM shape.
    let boundary = backdrop
    while (boundary.parentElement && boundary.parentElement !== document.body && !boundary.parentElement.classList.contains('app')) {
      boundary = boundary.parentElement
    }
    const host = boundary.parentElement ?? document.body
    const siblings = Array.from(host.children).filter((node): node is HTMLElement => node !== boundary)
    inerted.current = siblings.map((element) => ({ element, hadAttribute: element.hasAttribute('inert') }))
    for (const element of siblings) element.setAttribute('inert', '')
    return restoreBackground
  }, [])
  useEffect(() => { dialog.current?.querySelector<HTMLElement>('button, input:not([hidden])')?.focus() }, [])
  useEffect(() => {
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { event.preventDefault(); close(); return }
      if (event.key !== 'Tab' || !dialog.current) return
      const focusable = Array.from(dialog.current.querySelectorAll<HTMLElement>('button:not([disabled]), a[href], input:not([disabled]):not([hidden])'))
      if (!focusable.length) return
      const first = focusable[0], last = focusable[focusable.length - 1]
      if (!dialog.current.contains(document.activeElement)) { event.preventDefault(); first.focus(); return }
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus() }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus() }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      document.body.style.overflow = previousOverflow
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  if (!profile) return null
  const settings = profile.settings
  const download = async () => {
    try {
      const blob = new Blob([JSON.stringify(await exportProgressBackup(), null, 2)], { type: 'application/json' })
      const url = URL.createObjectURL(blob); const link = document.createElement('a')
      const date = new Date().toISOString().slice(0, 10)
      link.href = url; link.download = `flowvocab-backup-${date}.json`; link.click(); URL.revokeObjectURL(url)
      setMessage('学习数据已导出到本设备')
    } catch {
      setMessage('无法导出学习数据，请重试')
    }
  }
  const restore = async (input: HTMLInputElement) => {
    const selected = input.files?.[0]
    if (!selected) return
    if (selected.size > MAX_BACKUP_BYTES) {
      setMessage('备份文件过大（上限 10 MB），未更改学习数据')
      input.value = ''
      return
    }
    try { await importProgressBackup(JSON.parse(await selected.text())); setMessage('学习数据已恢复') }
    catch { setMessage('备份文件无效，未更改学习数据') }
    finally { input.value = '' }
  }
  const confirmReset = async () => {
    setResetInFlight(true)
    try {
      await resetProgress()
      setResetting(false)
      setMessage('学习进度已重置')
    } catch {
      setMessage('无法重置学习数据，请重试')
    } finally {
      setResetInFlight(false)
    }
  }
  return <div className="settings-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) close() }}>
    <section ref={dialog} className="settings-panel" role="dialog" aria-modal="true" aria-labelledby="settings-title">
      <div className="settings-heading"><div><p>本地优先</p><h2 id="settings-title">学习设置</h2></div><button className="settings-close" onClick={close} aria-label="关闭设置"><X size={18} aria-hidden="true" /></button></div>
      <div className="settings-range"><label htmlFor="settings-volume">音效音量</label> <output>{Math.round(settings.volume * 100)}%</output><input id="settings-volume" type="range" min="0" max="1" step=".05" value={settings.volume} onChange={(event) => void updateSettings({ volume: Number(event.target.value) })} /></div>
      <div className="settings-range"><label htmlFor="settings-rate">语音速度</label> <output>{settings.voiceRate.toFixed(1)}x</output><input id="settings-rate" type="range" min=".6" max="1.4" step=".1" value={settings.voiceRate} onChange={(event) => void updateSettings({ voiceRate: Number(event.target.value) })} /></div>
      <div className="settings-range"><label htmlFor="settings-goal">每日目标</label> <output>{planet?.dailyGoal ?? 100} XP</output><input id="settings-goal" type="range" min="40" max="400" step="10" value={planet?.dailyGoal ?? 100} onChange={(event) => void updateDailyGoal(Number(event.target.value))} /><small className="settings-hint">按自己的节奏定；目标只影响首页进度环，不会改变任何评分。</small></div>
      <label className="settings-check"><input type="checkbox" checked={settings.zenMode} onChange={(event) => void updateSettings({ zenMode: event.target.checked })} /> 安静模式（关闭音效）</label>
      <div className="settings-tabs" role="group" aria-label="间隔重复调度算法">
        <button type="button" className={scheduler === 'fsrs' ? 'btn btn-primary' : 'btn btn-ghost'} aria-pressed={scheduler === 'fsrs'} onClick={() => { saveSchedulerMode('fsrs'); setScheduler('fsrs') }}>FSRS-4.5 科学调度（推荐）</button>
        <button type="button" className={scheduler === 'classic' ? 'btn btn-primary' : 'btn btn-ghost'} aria-pressed={scheduler === 'classic'} onClick={() => { saveSchedulerMode('classic'); setScheduler('classic') }}>经典 1/3/7/15/30 天</button>
      </div>
      <p className="settings-status" role="status">{durable === null ? '正在确认本机数据保留设置…' : durable ? '浏览器已授予持久存储保护（仍可手动清除）' : '浏览器未授予持久存储保护，可导出备份'}</p>
      {message && <p role="alert" className="settings-message">{message}</p>}
      <div className="settings-actions"><button onClick={() => void download()}><Download size={16} aria-hidden="true" />导出学习数据</button><button onClick={() => file.current?.click()}><Upload size={16} aria-hidden="true" />恢复学习数据</button><input ref={file} aria-label="恢复学习数据" type="file" accept="application/json" hidden onChange={(event) => void restore(event.currentTarget)} /></div>
      <DeckManagerPanel />
      <CloudSyncPanel />
      <ByokAiPanel />
      <OfflineWordBank />
      <AboutSection />
      <div className="settings-danger">{resetting ? <><p>此操作会清除本设备的学习进度，词库会保留。</p><button className="danger" disabled={resetInFlight} onClick={() => void confirmReset()}>{resetInFlight ? '正在重置…' : '确认重置'}</button><button disabled={resetInFlight} onClick={() => setResetting(false)}>取消</button></> : <button className="danger" onClick={() => setResetting(true)}><RotateCcw size={16} aria-hidden="true" />重置学习数据</button>}</div>
    </section>
  </div>
}
